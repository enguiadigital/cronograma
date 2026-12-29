import type {
  DayIndex,
  AppData,
  GridSettings,
  Activity,
  Appointment,
  Category,
  Schedule,
  Scenario,
  TimeRange,
} from '../types'
import { fitsGrid, rangesOverlap, validateActivity } from './conflict'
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
    schedules: exists
      ? data.schedules.map((a) => (a.id === schedule.id ? schedule : a))
      : [...data.schedules, schedule],
  }
}

/** Remove o cronograma e todas as suas atividades (os agendamentos com ele continuam: guardam a cópia do horário). */
export function removeSchedule(data: AppData, scheduleId: string): AppData {
  return {
    ...data,
    schedules: data.schedules.filter((a) => a.id !== scheduleId),
    activities: data.activities.filter((a) => a.scheduleId !== scheduleId),
  }
}

/**
 * Substitui a lista de categorias. Atividades de categorias removidas também são removidas (os agendamentos continuam:
 * guardam a cópia do horário).
 */
export function replaceCategories(data: AppData, categories: Category[]): AppData {
  const ids = new Set(categories.map((c) => c.id))
  return { ...data, categories, activities: data.activities.filter((a) => ids.has(a.categoryId)) }
}

/** Cria o agendamento ou substitui o de mesmo id. */
export function upsertAppointment(data: AppData, appointment: Appointment): AppData {
  const exists = data.appointments.some((a) => a.id === appointment.id)
  return {
    ...data,
    appointments: exists
      ? data.appointments.map((a) => (a.id === appointment.id ? appointment : a))
      : [...data.appointments, appointment],
  }
}

export function removeAppointment(data: AppData, appointmentId: string): AppData {
  return { ...data, appointments: data.appointments.filter((a) => a.id !== appointmentId) }
}

/** Acrescenta uma categoria ao fim da lista. */
export function addCategory(data: AppData, category: Category): AppData {
  return { ...data, categories: [...data.categories, category] }
}

export function upsertActivity(data: AppData, activity: Activity): AppData {
  const exists = data.activities.some((a) => a.id === activity.id)
  return {
    ...data,
    activities: exists
      ? data.activities.map((a) => (a.id === activity.id ? activity : a))
      : [...data.activities, activity],
  }
}

export function updateActivity(data: AppData, activityId: string, patch: Partial<Omit<Activity, 'id'>>): AppData {
  return { ...data, activities: data.activities.map((a) => (a.id === activityId ? { ...a, ...patch } : a)) }
}

/**
 * Copia as atividades de um cronograma para outro, cenário por cenário (a cópia tem os mesmos cenários, com outros ids, e o
 * mesmo principal). Os cenários e as atividades do destino são SUBSTITUÍDAS.
 */
export function duplicateSchedule(
  data: AppData,
  fromScheduleId: string,
  toScheduleId: string,
  genId: () => string = createId,
): AppData {
  const from = data.schedules.find((s) => s.id === fromScheduleId)
  if (fromScheduleId === toScheduleId || !from) return data
  const scenarioIds = new Map(from.scenarios.map((v) => [v.id, genId()]))
  const copies = data.activities
    .filter((a) => a.scheduleId === fromScheduleId)
    .map((a) => ({
      ...a,
      id: genId(),
      scheduleId: toScheduleId,
      scenarioId: scenarioIds.get(a.scenarioId) ?? a.scenarioId,
    }))
  return {
    ...data,
    schedules: data.schedules.map((s) =>
      s.id === toScheduleId
        ? {
            ...s,
            scenarios: from.scenarios.map((v) => ({ ...v, id: scenarioIds.get(v.id)! })),
            mainScenarioId: scenarioIds.get(from.mainScenarioId)!,
          }
        : s,
    ),
    activities: [...data.activities.filter((a) => a.scheduleId !== toScheduleId), ...copies],
  }
}

/** Total de minutos por categoria das atividades dadas (ex.: as de um cenário). */
export function minutesByCategory(activities: readonly Activity[]): Map<string, number> {
  const totals = new Map<string, number>()
  for (const a of activities) {
    totals.set(a.categoryId, (totals.get(a.categoryId) ?? 0) + (a.endMinutes - a.startMinutes))
  }
  return totals
}

/* ---------- Cenários ---------- */

/** Altera o cenário `scenarioId` do cronograma (nada muda se um dos dois não existir). */
function mapScenarios(data: AppData, scheduleId: string, change: (s: Schedule) => Schedule): AppData {
  return { ...data, schedules: data.schedules.map((s) => (s.id === scheduleId ? change(s) : s)) }
}

/**
 * Cria o cenário `scenario` no cronograma, ao fim da lista, com uma cópia das atividades do cenário `fromScenarioId` (outros
 * ids). Ele não vira o principal.
 */
export function addScenario(
  data: AppData,
  scheduleId: string,
  scenario: Scenario,
  fromScenarioId: string,
  genId: () => string = createId,
): AppData {
  const copies = data.activities
    .filter((a) => a.scheduleId === scheduleId && a.scenarioId === fromScenarioId)
    .map((a) => ({ ...a, id: genId(), scenarioId: scenario.id }))
  return {
    ...mapScenarios(data, scheduleId, (s) => ({ ...s, scenarios: [...s.scenarios, scenario] })),
    activities: [...data.activities, ...copies],
  }
}

export function renameScenario(data: AppData, scheduleId: string, scenarioId: string, name: string): AppData {
  return mapScenarios(data, scheduleId, (s) => ({
    ...s,
    scenarios: s.scenarios.map((v) => (v.id === scenarioId ? { ...v, name } : v)),
  }))
}

/** Passa a usar o cenário na agenda. */
export function setMainScenario(data: AppData, scheduleId: string, scenarioId: string): AppData {
  return mapScenarios(data, scheduleId, (s) =>
    s.scenarios.some((v) => v.id === scenarioId) ? { ...s, mainScenarioId: scenarioId } : s,
  )
}

/** Exclui o cenário e as atividades dele. O principal (e o único) não pode ser excluído: nada muda. */
export function removeScenario(data: AppData, scheduleId: string, scenarioId: string): AppData {
  const schedule = data.schedules.find((s) => s.id === scheduleId)
  if (!schedule || schedule.mainScenarioId === scenarioId || schedule.scenarios.length < 2) return data
  return {
    ...mapScenarios(data, scheduleId, (s) => ({ ...s, scenarios: s.scenarios.filter((v) => v.id !== scenarioId) })),
    activities: data.activities.filter((a) => !(a.scheduleId === scheduleId && a.scenarioId === scenarioId)),
  }
}

/** Atividades do cenário principal de cada cronograma (as que valem na agenda). */
export function mainActivities(data: Pick<AppData, 'schedules' | 'activities'>): Activity[] {
  const main = new Map(data.schedules.map((s) => [s.id, s.mainScenarioId]))
  return data.activities.filter((a) => main.get(a.scheduleId) === a.scenarioId)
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

/** O que acontece com uma atividade existente ao ser sobreposta por outra (ver `overwriteRanges`). */
export type OverwriteEffect = { activity: Activity; effect: 'removed' | 'trimmed' | 'split' }

/**
 * Abre espaço para novas atividades (`ranges`) no cenário do cronograma, ajustando as que já estão lá e se sobrepõem:
 * - coberta por inteiro: é excluída;
 * - a nova fica no meio dela: é dividida em duas (antes e depois da nova);
 * - sobreposição numa das pontas: é encurtada (perde a parte sobreposta).
 * `keepIds`: atividades que não são mexidas (ex.: a própria atividade que está sendo movida).
 * Devolve as atividades resultantes e, para cada original afetada, o que aconteceu com ela.
 */
export function overwriteRanges(
  activities: readonly Activity[],
  scheduleId: string,
  scenarioId: string,
  ranges: readonly TimeRange[],
  keepIds: ReadonlySet<string> = new Set(),
  genId: () => string = createId,
): { activities: Activity[]; effects: OverwriteEffect[] } {
  let result = [...activities]
  const origin = new Map<string, Activity>() // id do pedaço → original
  for (const a of activities) origin.set(a.id, a)
  for (const r of ranges) {
    const next: Activity[] = []
    for (const a of result) {
      if (
        keepIds.has(a.id) ||
        a.scheduleId !== scheduleId ||
        a.scenarioId !== scenarioId ||
        a.day !== r.day ||
        !rangesOverlap(a, r)
      ) {
        next.push(a)
        continue
      }
      if (r.startMinutes > a.startMinutes) next.push({ ...a, endMinutes: r.startMinutes })
      if (r.endMinutes < a.endMinutes) {
        const piece = r.startMinutes > a.startMinutes ? { ...a, id: genId() } : a
        origin.set(piece.id, origin.get(a.id) ?? a)
        next.push({ ...piece, startMinutes: r.endMinutes })
      }
    }
    result = next
  }
  const effects: OverwriteEffect[] = []
  for (const original of activities) {
    if (keepIds.has(original.id)) continue
    const pieces = result.filter((a) => origin.get(a.id) === original)
    const unchanged =
      pieces.length === 1 &&
      pieces[0].startMinutes === original.startMinutes &&
      pieces[0].endMinutes === original.endMinutes
    if (unchanged) continue
    const effect = pieces.length === 0 ? 'removed' : pieces.length > 1 ? 'split' : 'trimmed'
    effects.push({ activity: original, effect })
  }
  return { activities: result, effects }
}

/** Posição de uma atividade a colar (dia e horário). */
export type Placement = Pick<Activity, 'day' | 'startMinutes' | 'endMinutes'>

/**
 * Onde colar um grupo de atividades (uma ou várias) no cenário `scenarioId` do cronograma `scheduleId`, mantendo as
 * posições relativas entre elas (diferença de dias e de horários).
 * - Com `target`: o canto superior esquerdo do grupo (menor dia, menor início) vai para `target`.
 *   O grupo é deslocado no tempo, se preciso, para caber no período. Null se houver conflito.
 * - Sem `target`: nos mesmos dias, no primeiro horário livre logo depois do grupo original.
 * Retorna as novas posições (na mesma ordem de `group`) ou null.
 */
export function placeGroup(
  activities: readonly Activity[],
  scheduleId: string,
  scenarioId: string,
  group: readonly Placement[],
  target: { day: DayIndex; startMinutes: number } | null,
  grid: GridSettings,
  /** Com `target`: aceita sobrepor outras atividades (só confere a grade); quem chama decide o que fazer com elas. */
  allowOverlap = false,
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
        validateActivity(allowOverlap ? [] : activities, { scheduleId, scenarioId, ...p }, undefined, grid) === null,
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

/**
 * Novas posições de duas atividades que trocam de lugar (cada uma mantém a duração):
 * - em dias diferentes: cada uma vai para o dia e o horário de início da outra;
 * - no mesmo dia: a que vinha depois passa a começar no início da primeira, e a primeira passa a terminar onde a
 *   segunda terminava (o espaço entre elas se mantém e as duas não se sobrepõem, mesmo com durações diferentes).
 */
export function swapPlacements(a: Placement, b: Placement): [Placement, Placement] {
  const duration = (p: Placement) => p.endMinutes - p.startMinutes
  if (a.day !== b.day) {
    return [
      { day: b.day, startMinutes: b.startMinutes, endMinutes: b.startMinutes + duration(a) },
      { day: a.day, startMinutes: a.startMinutes, endMinutes: a.startMinutes + duration(b) },
    ]
  }
  const [first, second] = a.startMinutes <= b.startMinutes ? [a, b] : [b, a]
  const movedSecond = {
    day: first.day,
    startMinutes: first.startMinutes,
    endMinutes: first.startMinutes + duration(second),
  }
  const movedFirst = {
    day: first.day,
    startMinutes: second.endMinutes - duration(first),
    endMinutes: second.endMinutes,
  }
  return first === a ? [movedFirst, movedSecond] : [movedSecond, movedFirst]
}

/** Liga (com o id da cópia pública) ou desliga (`undefined`) o compartilhamento por link de um cronograma. */
export function setScheduleShare(data: AppData, scheduleId: string, shareId: string | undefined): AppData {
  return {
    ...data,
    schedules: data.schedules.map((s) => {
      if (s.id !== scheduleId) return s
      const { shareId: _old, ...rest } = s
      return shareId ? { ...rest, shareId } : rest
    }),
  }
}
