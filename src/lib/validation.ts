import type { DayIndex, AppData, RootData, ScheduleSettings, Activity, ActivityType, Agenda, Schedule } from '../types'
import { normalizeHex } from './color'
import { isScheduleColor } from './palette'
import { findConflicts, isAligned, isWithinBounds } from './conflict'
import { DAYS, DEFAULT_SETTINGS, MIDNIGHT, STEP, formatRange, isDayIndex } from './time'

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function asArray(value: unknown, field: string): unknown[] {
  if (!Array.isArray(value)) throw new Error(`Campo "${field}" ausente ou não é uma lista.`)
  return value
}

const nonEmptyString = (v: unknown): v is string => typeof v === 'string' && v.trim() !== ''

/**
 * Valida dados vindos de fora (localStorage, arquivo JSON importado, API)
 * e devolve um `AppData` limpo (os dados de um cronograma). Lança `Error` com mensagem legível
 * se algo estiver errado.
 */
export function parseAppData(raw: unknown): AppData {
  if (!isObject(raw)) throw new Error('O conteúdo não é um objeto JSON válido.')
  const input = raw

  const agendas: Agenda[] = asArray(input.agendas, 'agendas').map((t, i) => {
    if (!isObject(t) || !nonEmptyString(t.id) || !nonEmptyString(t.name)) {
      throw new Error(`Agenda #${i + 1} inválida (precisa de "id" e "name").`)
    }
    return { id: t.id, name: t.name }
  })

  const activityTypes: ActivityType[] = asArray(input.activityTypes, 'activityTypes').map((t, i) => {
    const color = isObject(t) && typeof t.color === 'string' ? normalizeHex(t.color) : null
    if (!isObject(t) || !nonEmptyString(t.id) || !nonEmptyString(t.name) || !color) {
      throw new Error(`Categoria #${i + 1} inválida (precisa de "id", "name" e "color" em hexadecimal).`)
    }
    return { id: t.id, name: t.name, color }
  })

  const settings = parseSettings(input.settings)
  assertUniqueIds(agendas, 'agendas')
  assertUniqueIds(activityTypes, 'categorias')
  const agendaIds = new Set(agendas.map((t) => t.id))
  const typeIds = new Set(activityTypes.map((t) => t.id))

  const activities: Activity[] = []
  asArray(input.activities, 'activities').forEach((s, i) => {
    const label = `Atividade #${i + 1}`
    if (!isObject(s) || !nonEmptyString(s.id)) throw new Error(`${label} inválida.`)
    if (typeof s.agendaId !== 'string' || !agendaIds.has(s.agendaId))
      throw new Error(`${label}: agenda inexistente.`)
    if (typeof s.typeId !== 'string' || !typeIds.has(s.typeId)) throw new Error(`${label}: categoria inexistente.`)
    if (!isDayIndex(s.day)) throw new Error(`${label}: dia inválido (use 0 = segunda … 6 = domingo).`)
    if (!settings.days.includes(s.day)) throw new Error(`${label}: ${DAYS[s.day]} não está entre os dias configurados.`)
    if (typeof s.startMinutes !== 'number' || typeof s.endMinutes !== 'number')
      throw new Error(`${label}: horários inválidos.`)

    const activity: Activity = {
      id: s.id,
      agendaId: s.agendaId,
      typeId: s.typeId,
      day: s.day,
      startMinutes: s.startMinutes,
      endMinutes: s.endMinutes,
      ...(nonEmptyString(s.description) ? { description: s.description } : {}),
    }
    if (!isWithinBounds(activity, settings)) {
      throw new Error(`${label}: horário fora de ${formatRange(settings.startMinutes, settings.endMinutes)}.`)
    }
    if (!isAligned(activity)) throw new Error(`${label}: horários devem ser múltiplos de 30 minutos.`)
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

  return { agendas, activityTypes, activities, settings }
}

/** Configuração ausente (dados antigos) vira a padrão; presente, precisa ser válida. */
function parseSettings(value: unknown): ScheduleSettings {
  if (value === undefined) return { ...DEFAULT_SETTINGS, days: [...DEFAULT_SETTINGS.days] }
  if (!isObject(value)) throw new Error('Configuração inválida.')
  const { days, startMinutes, endMinutes } = value
  if (!Array.isArray(days) || days.length === 0 || !days.every(isDayIndex)) {
    throw new Error('Configuração inválida: escolha pelo menos um dia (0 = segunda … 6 = domingo).')
  }
  const valid = (m: unknown): m is number => typeof m === 'number' && Number.isInteger(m) && m % STEP === 0
  if (!valid(startMinutes) || !valid(endMinutes) || startMinutes < 0 || endMinutes > MIDNIGHT || endMinutes <= startMinutes) {
    throw new Error('Configuração inválida: período deve ir de 00:00 a 24:00, em múltiplos de 30 minutos, com fim depois do início.')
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

/** Valida a lista de cronogramas salva (ids únicos, dados válidos; pode estar vazia). */
export function parseRootData(raw: unknown): RootData {
  if (!isObject(raw)) throw new Error('O conteúdo não é um objeto JSON válido.')
  const schedules: Schedule[] = asArray(raw.schedules, 'schedules').map((w, i) => {
    if (!isObject(w) || !nonEmptyString(w.id) || !nonEmptyString(w.name)) {
      throw new Error(`Cronograma #${i + 1} inválido (precisa de "id" e "name").`)
    }
    try {
      // Família de cor do Tailwind (ex.: "blue"); outros valores são ignorados.
      const color = isScheduleColor(w.color) ? w.color : undefined
      return { id: w.id, name: w.name, ...(color ? { color } : {}), data: parseAppData(w.data) }
    } catch (error) {
      throw new Error(`Cronograma "${w.name}": ${(error as Error).message}`)
    }
  })
  assertUniqueIds(schedules, 'cronogramas')
  return { schedules }
}
