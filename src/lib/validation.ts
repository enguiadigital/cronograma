import type { DayIndex, AppData, GridSettings, Activity, Appointment, Category, Schedule, Scenario } from '../types'
import { normalizeHex } from './color'
import { isISODate } from './dates'
import { findConflicts, isWithinBounds } from './conflict'
import { DAYS, MIDNIGHT, STEP, formatRange, isDayIndex } from './time'

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function asArray(value: unknown, field: string): unknown[] {
  if (!Array.isArray(value)) throw new Error(`Campo "${field}" ausente ou não é uma lista.`)
  return value
}

const nonEmptyString = (v: unknown): v is string => typeof v === 'string' && v.trim() !== ''

/**
 * Valida dados vindos de fora (localStorage ou, no futuro, uma API) e devolve um `AppData` limpo.
 * Lança `Error` com mensagem legível se algo estiver errado.
 */
export function parseAppData(raw: unknown): AppData {
  if (!isObject(raw)) throw new Error('O conteúdo não é um objeto JSON válido.')
  const input = raw

  const schedules: Schedule[] = asArray(input.schedules, 'schedules').map((a, i) => {
    if (!isObject(a) || !nonEmptyString(a.id) || !nonEmptyString(a.name)) {
      throw new Error(`Profissional #${i + 1} inválido (precisa de "id", "name" e "grid").`)
    }
    try {
      return {
        id: a.id,
        name: a.name,
        grid: parseGrid(a.grid),
        ...parseScenarios(a.id, a.scenarios ?? a.versions, a.mainScenarioId ?? a.mainVersionId),
        ...(nonEmptyString(a.shareId) ? { shareId: a.shareId } : {}),
      }
    } catch (error) {
      throw new Error(`Profissional "${a.name}": ${(error as Error).message}`)
    }
  })

  const categories: Category[] = asArray(input.categories, 'categories').map((c, i) => {
    const color = isObject(c) && typeof c.color === 'string' ? normalizeHex(c.color) : null
    if (!isObject(c) || !nonEmptyString(c.id) || !nonEmptyString(c.name) || !color) {
      throw new Error(`Categoria #${i + 1} inválida (precisa de "id", "name" e "color" em hexadecimal).`)
    }
    return { id: c.id, name: c.name, color, ...(typeof c.bookable === 'boolean' ? { bookable: c.bookable } : {}) }
  })

  assertUniqueIds(schedules, 'profissionais')
  assertUniqueIds(categories, 'categorias')
  const scheduleById = new Map(schedules.map((a) => [a.id, a]))
  const categoryIds = new Set(categories.map((c) => c.id))

  const activities: Activity[] = []
  asArray(input.activities, 'activities').forEach((a, i) => {
    const label = `Atividade #${i + 1}`
    if (!isObject(a) || !nonEmptyString(a.id)) throw new Error(`${label} inválida.`)
    const schedule = typeof a.scheduleId === 'string' ? scheduleById.get(a.scheduleId) : undefined
    if (typeof a.scheduleId !== 'string' || !schedule) throw new Error(`${label}: profissional inexistente.`)
    const grid = schedule.grid
    // `versionId`: nome do campo antes de "versão" virar "cenário". Sem nenhum (dados de antes dos cenários): fica no
    // principal.
    const savedScenarioId = a.scenarioId ?? a.versionId
    const scenarioId = savedScenarioId === undefined ? schedule.mainScenarioId : savedScenarioId
    if (typeof scenarioId !== 'string' || !schedule.scenarios.some((v) => v.id === scenarioId))
      throw new Error(`${label}: cenário inexistente.`)
    if (typeof a.categoryId !== 'string' || !categoryIds.has(a.categoryId))
      throw new Error(`${label}: categoria inexistente.`)
    if (!isDayIndex(a.day)) throw new Error(`${label}: dia inválido (use 0 = segunda … 6 = domingo).`)
    if (!grid.days.includes(a.day)) throw new Error(`${label}: ${DAYS[a.day]} não está entre os dias do cronograma.`)
    // Qualquer minuto do dia (não precisa ser múltiplo de 30: o horário é livre, a grade só desenha as linhas).
    if (
      typeof a.startMinutes !== 'number' ||
      typeof a.endMinutes !== 'number' ||
      !Number.isInteger(a.startMinutes) ||
      !Number.isInteger(a.endMinutes)
    )
      throw new Error(`${label}: horários inválidos.`)

    const activity: Activity = {
      id: a.id,
      scheduleId: a.scheduleId,
      scenarioId,
      categoryId: a.categoryId,
      day: a.day,
      startMinutes: a.startMinutes,
      endMinutes: a.endMinutes,
      ...(nonEmptyString(a.description) ? { description: a.description } : {}),
    }
    if (!isWithinBounds(activity, grid)) {
      throw new Error(`${label}: horário fora de ${formatRange(grid.startMinutes, grid.endMinutes)}.`)
    }
    const conflict = findConflicts(activities, activity)[0]
    if (conflict) {
      throw new Error(
        `${label}: sobreposição em ${DAYS[activity.day]} ` +
          `(${formatRange(activity.startMinutes, activity.endMinutes)} × ${formatRange(conflict.startMinutes, conflict.endMinutes)}).`,
      )
    }
    activities.push(activity)
  })
  assertUniqueIds(activities, 'atividades')

  const appointments = parseAppointments(input.appointments, activities, schedules, categories)

  return { schedules, categories, activities, appointments }
}

/**
 * Agendamentos (opcional: dados de antes deles não têm o campo). Cada um guarda a cópia do horário de quando foi feito,
 * então não depende das atividades, categorias e cronogramas atuais. O avulso (sem atividade) pode não ter cronograma
 * nem categoria. Agendamentos de uma versão anterior (só com
 * `activityId`) recebem a cópia da atividade, se ela ainda existir; senão são descartados.
 */
function parseAppointments(
  value: unknown,
  activities: Activity[],
  schedules: Schedule[],
  categories: Category[],
): Appointment[] {
  if (value === undefined) return []
  const activityById = new Map(activities.map((a) => [a.id, a]))
  const scheduleById = new Map(schedules.map((s) => [s.id, s]))
  const categoryById = new Map(categories.map((c) => [c.id, c]))
  const minutes = (m: unknown): m is number => typeof m === 'number' && Number.isInteger(m) && m >= 0 && m <= MIDNIGHT
  const appointments: Appointment[] = []
  asArray(value, 'appointments').forEach((a, i) => {
    const label = `Agendamento #${i + 1}`
    if (!isObject(a) || !nonEmptyString(a.id) || !nonEmptyString(a.title)) {
      throw new Error(`${label} inválido (precisa de "id" e "title").`)
    }
    if (!isISODate(a.date)) throw new Error(`${label}: data inválida (use AAAA-MM-DD).`)

    let slot: Pick<
      Appointment,
      'startMinutes' | 'endMinutes' | 'scheduleId' | 'scheduleName' | 'categoryId' | 'categoryName' | 'categoryColor'
    >
    if (minutes(a.startMinutes) && minutes(a.endMinutes)) {
      if (a.endMinutes <= a.startMinutes) throw new Error(`${label}: o fim precisa ser depois do início.`)
      // Cronograma e categoria: obrigatórios no agendamento de um horário; opcionais no avulso (sem atividade).
      const scheduleId = nonEmptyString(a.scheduleId) ? a.scheduleId : undefined
      const categoryId = nonEmptyString(a.categoryId) ? a.categoryId : undefined
      if (nonEmptyString(a.activityId) && (!scheduleId || !categoryId)) {
        throw new Error(`${label}: falta o profissional ou a categoria do horário.`)
      }
      const color = typeof a.categoryColor === 'string' ? normalizeHex(a.categoryColor) : null
      slot = {
        startMinutes: a.startMinutes,
        endMinutes: a.endMinutes,
        ...(scheduleId
          ? {
              scheduleId,
              scheduleName: nonEmptyString(a.scheduleName)
                ? a.scheduleName
                : (scheduleById.get(scheduleId)?.name ?? '?'),
            }
          : {}),
        ...(categoryId
          ? {
              categoryId,
              categoryName: nonEmptyString(a.categoryName)
                ? a.categoryName
                : (categoryById.get(categoryId)?.name ?? '?'),
              categoryColor: color ?? categoryById.get(categoryId)?.color ?? '#cbd5e1',
            }
          : {}),
      }
    } else {
      // Versão anterior: o horário vinha da atividade.
      const activity = typeof a.activityId === 'string' ? activityById.get(a.activityId) : undefined
      const schedule = activity && scheduleById.get(activity.scheduleId)
      const category = activity && categoryById.get(activity.categoryId)
      if (!activity || !schedule || !category) return
      slot = {
        startMinutes: activity.startMinutes,
        endMinutes: activity.endMinutes,
        scheduleId: schedule.id,
        scheduleName: schedule.name,
        categoryId: category.id,
        categoryName: category.name,
        categoryColor: category.color,
      }
    }
    appointments.push({
      id: a.id,
      date: a.date,
      ...slot,
      ...(nonEmptyString(a.activityId) ? { activityId: a.activityId } : {}),
      title: a.title,
      ...(nonEmptyString(a.description) ? { description: a.description } : {}),
      ...(a.mode === 'presencial' || a.mode === 'online' ? { mode: a.mode } : {}),
      ...(nonEmptyString(a.location) ? { location: a.location } : {}),
    })
  })
  assertUniqueIds(appointments, 'agendamentos')
  return appointments
}

/**
 * Cenários do cronograma e o principal. Dados de antes dos cenários (sem o campo) ganham um só, "Cenário 1", que fica
 * como principal (as atividades sem cenário vão para ele). Aceita os nomes antigos dos campos (`versions`,
 * `mainVersionId`, de quando os cenários se chamavam "versões") e os nomes padrão antigos ("Versão N") viram "Cenário N".
 */
function parseScenarios(
  scheduleId: string,
  value: unknown,
  mainScenarioId: unknown,
): Pick<Schedule, 'scenarios' | 'mainScenarioId'> {
  if (value === undefined) {
    const id = `${scheduleId}:v1`
    return { scenarios: [{ id, name: 'Cenário 1' }], mainScenarioId: id }
  }
  const scenarios: Scenario[] = asArray(value, 'scenarios').map((v, i) => {
    if (!isObject(v) || !nonEmptyString(v.id) || !nonEmptyString(v.name)) {
      throw new Error(`cenário #${i + 1} inválido (precisa de "id" e "name").`)
    }
    // Nome padrão de antes da troca de "versão" por "cenário" ("Versão 2" → "Cenário 2").
    return { id: v.id, name: v.name.replace(/^Versão (\d+)$/, 'Cenário $1') }
  })
  if (scenarios.length === 0) throw new Error('precisa de pelo menos um cenário.')
  assertUniqueIds(scenarios, 'cenários')
  const main = scenarios.find((v) => v.id === mainScenarioId) ?? scenarios[0]
  return { scenarios, mainScenarioId: main.id }
}

/** Grade (dias e período), obrigatória. */
function parseGrid(value: unknown): GridSettings {
  if (!isObject(value)) throw new Error('Grade ausente ou inválida.')
  const { days, startMinutes, endMinutes } = value
  if (!Array.isArray(days) || days.length === 0 || !days.every(isDayIndex)) {
    throw new Error('Grade inválida: escolha pelo menos um dia (0 = segunda … 6 = domingo).')
  }
  const valid = (m: unknown): m is number => typeof m === 'number' && Number.isInteger(m) && m % STEP === 0
  if (
    !valid(startMinutes) ||
    !valid(endMinutes) ||
    startMinutes < 0 ||
    endMinutes > MIDNIGHT ||
    endMinutes <= startMinutes
  ) {
    throw new Error(
      'Grade inválida: período deve ir de 00:00 a 24:00, em múltiplos de 30 minutos, com fim depois do início.',
    )
  }
  const unique = [...new Set(days as DayIndex[])].sort((a, b) => a - b)
  return { days: unique, startMinutes, endMinutes }
}

function assertUniqueIds(items: { id: string }[], what: string) {
  const seen = new Set<string>()
  for (const { id } of items) {
    if (seen.has(id)) throw new Error(`Id duplicado em ${what}: "${id}".`)
    seen.add(id)
  }
}
