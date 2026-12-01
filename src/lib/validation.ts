import type { DayIndex, AppData, GridSettings, Activity, Category, Schedule } from '../types'
import { normalizeHex } from './color'
import { isThemeColor } from './palette'
import { findConflicts, isAligned, isWithinBounds } from './conflict'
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
      throw new Error(`Cronograma #${i + 1} inválido (precisa de "id", "name" e "grid").`)
    }
    try {
      // Tema: família de cor do Tailwind (ex.: "blue"); outros valores são ignorados.
      const color = isThemeColor(a.color) ? a.color : undefined
      return { id: a.id, name: a.name, grid: parseGrid(a.grid), ...(color ? { color } : {}) }
    } catch (error) {
      throw new Error(`Cronograma "${a.name}": ${(error as Error).message}`)
    }
  })

  const categories: Category[] = asArray(input.categories, 'categories').map((c, i) => {
    const color = isObject(c) && typeof c.color === 'string' ? normalizeHex(c.color) : null
    if (!isObject(c) || !nonEmptyString(c.id) || !nonEmptyString(c.name) || !color) {
      throw new Error(`Categoria #${i + 1} inválida (precisa de "id", "name" e "color" em hexadecimal).`)
    }
    return { id: c.id, name: c.name, color }
  })

  assertUniqueIds(schedules, 'cronogramas')
  assertUniqueIds(categories, 'categorias')
  const gridBySchedule = new Map(schedules.map((a) => [a.id, a.grid]))
  const categoryIds = new Set(categories.map((c) => c.id))

  const activities: Activity[] = []
  asArray(input.activities, 'activities').forEach((a, i) => {
    const label = `Atividade #${i + 1}`
    if (!isObject(a) || !nonEmptyString(a.id)) throw new Error(`${label} inválida.`)
    const grid = typeof a.scheduleId === 'string' ? gridBySchedule.get(a.scheduleId) : undefined
    if (typeof a.scheduleId !== 'string' || !grid) throw new Error(`${label}: cronograma inexistente.`)
    if (typeof a.categoryId !== 'string' || !categoryIds.has(a.categoryId)) throw new Error(`${label}: categoria inexistente.`)
    if (!isDayIndex(a.day)) throw new Error(`${label}: dia inválido (use 0 = segunda … 6 = domingo).`)
    if (!grid.days.includes(a.day)) throw new Error(`${label}: ${DAYS[a.day]} não está entre os dias do cronograma.`)
    if (typeof a.startMinutes !== 'number' || typeof a.endMinutes !== 'number')
      throw new Error(`${label}: horários inválidos.`)

    const activity: Activity = {
      id: a.id,
      scheduleId: a.scheduleId,
      categoryId: a.categoryId,
      day: a.day,
      startMinutes: a.startMinutes,
      endMinutes: a.endMinutes,
      ...(nonEmptyString(a.description) ? { description: a.description } : {}),
    }
    if (!isWithinBounds(activity, grid)) {
      throw new Error(`${label}: horário fora de ${formatRange(grid.startMinutes, grid.endMinutes)}.`)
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

  return { schedules, categories, activities }
}

/** Grade (dias e período), obrigatória. */
function parseGrid(value: unknown): GridSettings {
  if (!isObject(value)) throw new Error('Grade ausente ou inválida.')
  const { days, startMinutes, endMinutes } = value
  if (!Array.isArray(days) || days.length === 0 || !days.every(isDayIndex)) {
    throw new Error('Grade inválida: escolha pelo menos um dia (0 = segunda … 6 = domingo).')
  }
  const valid = (m: unknown): m is number => typeof m === 'number' && Number.isInteger(m) && m % STEP === 0
  if (!valid(startMinutes) || !valid(endMinutes) || startMinutes < 0 || endMinutes > MIDNIGHT || endMinutes <= startMinutes) {
    throw new Error('Grade inválida: período deve ir de 00:00 a 24:00, em múltiplos de 30 minutos, com fim depois do início.')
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
