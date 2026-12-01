import type { DayIndex, AppData, GridSettings, Activity, Category, Schedule } from '../types'
import { fitsGrid, validateActivity } from './conflict'
import { createId } from './misc'
import { STEP } from './time'

/**
 * Operações puras sobre os dados (cronogramas, categorias e atividades). Cada uma recebe o estado atual
 * e devolve um novo estado, sem mutar o original (o que permite desfazer/refazer).
 */

export function upsertSchedule(data: AppData, schedule: Schedule): AppData {
  const exists = data.schedules.some((a) => a.id === schedule.id)
  return {
    ...data,
    schedules: exists ? data.schedules.map((a) => (a.id === schedule.id ? schedule : a)) : [...data.schedules, schedule],
  }
}

/** Remove o cronograma e todas as suas atividades. */
export function removeSchedule(data: AppData, scheduleId: string): AppData {
  return {
    ...data,
    schedules: data.schedules.filter((a) => a.id !== scheduleId),
    activities: data.activities.filter((a) => a.scheduleId !== scheduleId),
  }
}

/** Substitui a lista de categorias. Atividades de categorias removidas também são removidas. */
export function replaceCategories(data: AppData, categories: Category[]): AppData {
  const ids = new Set(categories.map((c) => c.id))
  return { ...data, categories, activities: data.activities.filter((a) => ids.has(a.categoryId)) }
}

/** Acrescenta uma categoria ao fim da lista. */
export function addCategory(data: AppData, category: Category): AppData {
  return { ...data, categories: [...data.categories, category] }
}

export function upsertActivity(data: AppData, activity: Activity): AppData {
  const exists = data.activities.some((a) => a.id === activity.id)
  return {
    ...data,
    activities: exists ? data.activities.map((a) => (a.id === activity.id ? activity : a)) : [...data.activities, activity],
  }
}

export function updateActivity(data: AppData, activityId: string, patch: Partial<Omit<Activity, 'id'>>): AppData {
  return { ...data, activities: data.activities.map((a) => (a.id === activityId ? { ...a, ...patch } : a)) }
}

/**
 * Copia as atividades de um cronograma para outro.
 * As atividades do destino são SUBSTITUÍDAS (evita conflitos).
 */
export function duplicateSchedule(
  data: AppData,
  fromScheduleId: string,
  toScheduleId: string,
  genId: () => string = createId,
): AppData {
  if (fromScheduleId === toScheduleId) return data
  const copies = data.activities
    .filter((a) => a.scheduleId === fromScheduleId)
    .map((a) => ({ ...a, id: genId(), scheduleId: toScheduleId }))
  return { ...data, activities: [...data.activities.filter((a) => a.scheduleId !== toScheduleId), ...copies] }
}

/** Total de minutos por categoria de um cronograma. */
export function minutesByCategory(activities: readonly Activity[], scheduleId: string): Map<string, number> {
  const totals = new Map<string, number>()
  for (const a of activities) {
    if (a.scheduleId !== scheduleId) continue
    totals.set(a.categoryId, (totals.get(a.categoryId) ?? 0) + (a.endMinutes - a.startMinutes))
  }
  return totals
}

/** Atividades que ficariam de fora com a grade dada (dia desabilitado ou fora do período). */
export function activitiesOutsideGrid(activities: readonly Activity[], grid: GridSettings): Activity[] {
  return activities.filter((a) => !fitsGrid(a, grid))
}

/**
 * Aplica uma nova grade (dias e período) a um cronograma. Atividades dele que não cabem na grade são removidas
 * (a interface avisa antes); as dos outros cronogramas não mudam.
 */
export function applyScheduleGrid(data: AppData, scheduleId: string, grid: GridSettings): AppData {
  const days = [...new Set(grid.days)].sort((a, b) => a - b)
  const next = { ...grid, days }
  return {
    ...data,
    schedules: data.schedules.map((a) => (a.id === scheduleId ? { ...a, grid: next } : a)),
    activities: data.activities.filter((a) => a.scheduleId !== scheduleId || fitsGrid(a, next)),
  }
}

/** Define o tema do cronograma (família de cor do Tailwind; `undefined` = padrão). Sem mudança, devolve o mesmo objeto. */
export function setScheduleColor(data: AppData, scheduleId: string, color: string | undefined): AppData {
  const schedule = data.schedules.find((a) => a.id === scheduleId)
  if (!schedule || schedule.color === color) return data
  const { color: _old, ...rest } = schedule
  const next: Schedule = color ? { ...rest, color } : rest
  return { ...data, schedules: data.schedules.map((a) => (a === schedule ? next : a)) }
}

/** Posição de uma atividade a colar (dia e horário). */
export type Placement = Pick<Activity, 'day' | 'startMinutes' | 'endMinutes'>

/**
 * Onde colar um grupo de atividades (uma ou várias) no cronograma `scheduleId`, mantendo as
 * posições relativas entre elas (diferença de dias e de horários).
 * - Com `target`: o canto superior esquerdo do grupo (menor dia, menor início) vai para `target`.
 *   O grupo é deslocado no tempo, se preciso, para caber no período. Null se houver conflito.
 * - Sem `target`: nos mesmos dias, no primeiro horário livre logo depois do grupo original.
 * Retorna as novas posições (na mesma ordem de `group`) ou null.
 */
export function placeGroup(
  activities: readonly Activity[],
  scheduleId: string,
  group: readonly Placement[],
  target: { day: DayIndex; startMinutes: number } | null,
  grid: GridSettings,
): Placement[] | null {
  if (group.length === 0) return null
  const minDay = Math.min(...group.map((g) => g.day))
  const minStart = Math.min(...group.map((g) => g.startMinutes))
  const maxEnd = Math.max(...group.map((g) => g.endMinutes))
  const lowest = grid.startMinutes - minStart // menor deslocamento que mantém tudo no período
  const highest = grid.endMinutes - maxEnd // maior deslocamento que mantém tudo no período

  const tryShift = (dayDelta: number, timeDelta: number): Placement[] | null => {
    const placed = group.map((g) => ({
      day: (g.day + dayDelta) as DayIndex,
      startMinutes: g.startMinutes + timeDelta,
      endMinutes: g.endMinutes + timeDelta,
    }))
    const ok = placed.every(
      (p) =>
        p.day >= 0 &&
        p.day <= 6 &&
        validateActivity(activities, { scheduleId, ...p }, undefined, grid) === null,
    )
    return ok ? placed : null
  }

  if (target) {
    const timeDelta = Math.min(Math.max(target.startMinutes - minStart, lowest), highest)
    return tryShift(target.day - minDay, timeDelta)
  }
  for (let delta = Math.max(maxEnd - minStart, lowest); delta <= highest; delta += STEP) {
    const placed = tryShift(0, delta)
    if (placed) return placed
  }
  return null
}
