import type { DayIndex, AppData, ScheduleSettings, Activity, ActivityType, Agenda } from '../types'
import { fitsSettings, validateActivity } from './conflict'
import { createId } from './misc'
import { STEP } from './time'

/**
 * Operações puras sobre os dados de um cronograma. Cada uma recebe o estado atual
 * e devolve um novo estado, sem mutar o original (o que permite desfazer/refazer).
 */

export function upsertAgenda(data: AppData, agenda: Agenda): AppData {
  const exists = data.agendas.some((t) => t.id === agenda.id)
  return {
    ...data,
    agendas: exists ? data.agendas.map((t) => (t.id === agenda.id ? agenda : t)) : [...data.agendas, agenda],
  }
}

/** Remove a agenda e todas as suas atividades. */
export function removeAgenda(data: AppData, agendaId: string): AppData {
  return {
    ...data,
    agendas: data.agendas.filter((t) => t.id !== agendaId),
    activities: data.activities.filter((s) => s.agendaId !== agendaId),
  }
}

/** Substitui a lista de tipos de atividade. Atividades de tipos removidos também são removidas. */
export function replaceActivityTypes(data: AppData, activityTypes: ActivityType[]): AppData {
  const ids = new Set(activityTypes.map((t) => t.id))
  return { ...data, activityTypes, activities: data.activities.filter((s) => ids.has(s.typeId)) }
}

/** Acrescenta um tipo de atividade ao fim da lista. */
export function addActivityType(data: AppData, activityType: ActivityType): AppData {
  return { ...data, activityTypes: [...data.activityTypes, activityType] }
}

export function upsertActivity(data: AppData, activity: Activity): AppData {
  const exists = data.activities.some((s) => s.id === activity.id)
  return {
    ...data,
    activities: exists ? data.activities.map((s) => (s.id === activity.id ? activity : s)) : [...data.activities, activity],
  }
}

export function updateActivity(data: AppData, activityId: string, patch: Partial<Omit<Activity, 'id'>>): AppData {
  return { ...data, activities: data.activities.map((s) => (s.id === activityId ? { ...s, ...patch } : s)) }
}

export function removeActivity(data: AppData, activityId: string): AppData {
  return { ...data, activities: data.activities.filter((s) => s.id !== activityId) }
}

/**
 * Copia as atividades de uma agenda para outra.
 * As atividades do destino são SUBSTITUÍDAS (evita conflitos).
 */
export function duplicateAgenda(
  data: AppData,
  fromAgendaId: string,
  toAgendaId: string,
  genId: () => string = createId,
): AppData {
  if (fromAgendaId === toAgendaId) return data
  const copies = data.activities
    .filter((s) => s.agendaId === fromAgendaId)
    .map((s) => ({ ...s, id: genId(), agendaId: toAgendaId }))
  return { ...data, activities: [...data.activities.filter((s) => s.agendaId !== toAgendaId), ...copies] }
}

/** Total de minutos por tipo de atividade de uma agenda. */
export function minutesByType(activities: readonly Activity[], agendaId: string): Map<string, number> {
  const totals = new Map<string, number>()
  for (const s of activities) {
    if (s.agendaId !== agendaId) continue
    totals.set(s.typeId, (totals.get(s.typeId) ?? 0) + (s.endMinutes - s.startMinutes))
  }
  return totals
}

/** Atividades que ficariam de fora com a configuração dada (dia desabilitado ou fora do período). */
export function activitiesOutsideSettings(activities: readonly Activity[], settings: ScheduleSettings): Activity[] {
  return activities.filter((s) => !fitsSettings(s, settings))
}

/**
 * Aplica uma nova configuração de dias e período. Atividades que não cabem nela são removidas
 * (a interface avisa antes).
 */
export function applySettings(data: AppData, settings: ScheduleSettings): AppData {
  const days = [...new Set(settings.days)].sort((a, b) => a - b)
  const next = { ...settings, days }
  return { ...data, settings: next, activities: data.activities.filter((s) => fitsSettings(s, next)) }
}

/** Posição de uma atividade a colar (dia e horário). */
export type Placement = Pick<Activity, 'day' | 'startMinutes' | 'endMinutes'>

/**
 * Onde colar um grupo de atividades (uma ou várias) na agenda `agendaId`, mantendo as
 * posições relativas entre elas (diferença de dias e de horários).
 * - Com `target`: o canto superior esquerdo do grupo (menor dia, menor início) vai para `target`.
 *   O grupo é deslocado no tempo, se preciso, para caber no período. Null se houver conflito.
 * - Sem `target`: nos mesmos dias, no primeiro horário livre logo depois do grupo original.
 * Retorna as novas posições (na mesma ordem de `group`) ou null.
 */
export function placeGroup(
  activities: readonly Activity[],
  agendaId: string,
  group: readonly Placement[],
  target: { day: DayIndex; startMinutes: number } | null,
  settings: ScheduleSettings,
): Placement[] | null {
  if (group.length === 0) return null
  const minDay = Math.min(...group.map((g) => g.day))
  const minStart = Math.min(...group.map((g) => g.startMinutes))
  const maxEnd = Math.max(...group.map((g) => g.endMinutes))
  const lowest = settings.startMinutes - minStart // menor deslocamento que mantém tudo no período
  const highest = settings.endMinutes - maxEnd // maior deslocamento que mantém tudo no período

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
        validateActivity(activities, { agendaId, ...p }, undefined, settings) === null,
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
