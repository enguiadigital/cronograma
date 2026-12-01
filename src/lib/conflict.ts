import type { GridSettings, Activity, TimeRange } from '../types'
import { DAYS, DEFAULT_GRID, STEP, formatMinutes, formatRange } from './time'

type Range = Pick<TimeRange, 'startMinutes' | 'endMinutes'>

/**
 * Dois intervalos semiabertos [início, fim) se sobrepõem?
 * Intervalos que apenas se encostam (08:00–09:00 e 09:00–10:00) NÃO se sobrepõem.
 */
export function rangesOverlap(a: Range, b: Range): boolean {
  return a.startMinutes < b.endMinutes && b.startMinutes < a.endMinutes
}

type ActivityCandidate = TimeRange & { scheduleId: string }

/** Atividades do mesmo cronograma e do mesmo dia que conflitam com o candidato. */
export function findConflicts(activities: readonly Activity[], candidate: ActivityCandidate, ignoreId?: string): Activity[] {
  return activities.filter(
    (a) =>
      a.id !== ignoreId &&
      a.scheduleId === candidate.scheduleId &&
      a.day === candidate.day &&
      rangesOverlap(a, candidate),
  )
}

type Period = Pick<GridSettings, 'startMinutes' | 'endMinutes'>

/** O intervalo está dentro do período configurado (padrão 08:00–21:00) e tem duração positiva? */
export function isWithinBounds(range: Range, period: Period = DEFAULT_GRID): boolean {
  return (
    range.startMinutes >= period.startMinutes &&
    range.endMinutes <= period.endMinutes &&
    range.endMinutes > range.startMinutes
  )
}

/** A atividade cabe na grade (dia habilitado e dentro do período)? */
export function fitsGrid(range: TimeRange, grid: GridSettings): boolean {
  return grid.days.includes(range.day) && isWithinBounds(range, grid)
}

/** Início e fim são múltiplos de 30 minutos? */
export function isAligned(range: Range): boolean {
  return range.startMinutes % STEP === 0 && range.endMinutes % STEP === 0
}

/** Valida uma atividade candidata. Retorna `null` se for válida, ou a mensagem de erro. */
export function validateActivity(
  activities: readonly Activity[],
  candidate: ActivityCandidate,
  ignoreId?: string,
  grid: GridSettings = DEFAULT_GRID,
): string | null {
  if (!grid.days.includes(candidate.day)) return `${DAYS[candidate.day]} não está entre os dias configurados.`
  if (!isWithinBounds(candidate, grid)) {
    return `O horário deve ficar entre ${formatMinutes(grid.startMinutes)} e ${formatMinutes(grid.endMinutes)}, com fim depois do início.`
  }
  if (!isAligned(candidate)) return 'Os horários devem ser múltiplos de 30 minutos.'
  const conflicts = findConflicts(activities, candidate, ignoreId)
  if (conflicts.length > 0) {
    const list = conflicts.map((c) => formatRange(c.startMinutes, c.endMinutes)).join(', ')
    return `Conflito com outra atividade neste dia (${list}).`
  }
  return null
}
