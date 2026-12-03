import type { Activity, DayIndex, GridSettings, TimeRange } from '../types'
import { STEP } from './time'

export type ArrowDirection = 'up' | 'down' | 'left' | 'right'

const byStart = (a: Activity, b: Activity) => a.startMinutes - b.startMinutes || a.endMinutes - b.endMinutes

/**
 * Atividade vizinha para navegar com as setas.
 * - Sem `currentId` (ou ele não está mais na grade): a primeira atividade (primeiro dia, mais cedo).
 * - ↑/↓: a anterior/próxima no mesmo dia.
 * - ←/→: no dia mais próximo (com atividades) naquela direção, a que mais se sobrepõe ao horário da atual; sem
 *   sobreposição, a de início mais próximo.
 * Retorna null quando não há para onde ir.
 */
export function neighborActivity(
  activities: Activity[],
  days: readonly DayIndex[],
  currentId: string | null,
  direction: ArrowDirection,
): Activity | null {
  const order = [...days].sort((a, b) => a - b)
  const visible = activities.filter((a) => order.includes(a.day))
  const current = visible.find((a) => a.id === currentId)
  if (!current) {
    for (const day of order) {
      const first = visible.filter((a) => a.day === day).sort(byStart)[0]
      if (first) return first
    }
    return null
  }

  if (direction === 'up' || direction === 'down') {
    const sameDay = visible.filter((a) => a.day === current.day).sort(byStart)
    const i = sameDay.findIndex((a) => a.id === current.id)
    return sameDay[i + (direction === 'down' ? 1 : -1)] ?? null
  }

  const step = direction === 'right' ? 1 : -1
  for (let i = order.indexOf(current.day) + step; i >= 0 && i < order.length; i += step) {
    const candidates = visible.filter((a) => a.day === order[i])
    if (candidates.length === 0) continue
    const overlap = (a: Activity) =>
      Math.min(a.endMinutes, current.endMinutes) - Math.max(a.startMinutes, current.startMinutes)
    const distance = (a: Activity) => Math.abs(a.startMinutes - current.startMinutes)
    return candidates.sort((a, b) => {
      const oa = Math.max(0, overlap(a))
      const ob = Math.max(0, overlap(b))
      return ob - oa || distance(a) - distance(b) || byStart(a, b)
    })[0]
  }
  return null
}

/**
 * Move com as setas a área de uma nova atividade (bloco provisório): ↑/↓ de 30 em 30 min mantendo a duração;
 * ←/→ para o dia ao lado da grade (todos os dias juntos, se forem vários). Com `resize`, ↑/↓ encurtam/esticam o
 * fim. Retorna null se não houver para onde ir.
 */
export function moveDraft(
  range: TimeRange,
  days: readonly DayIndex[],
  grid: GridSettings,
  direction: ArrowDirection,
  resize = false,
): { range: TimeRange; days: DayIndex[] } | null {
  const { startMinutes: start, endMinutes: end } = range
  if (direction === 'up' || direction === 'down') {
    const delta = direction === 'down' ? STEP : -STEP
    if (resize) {
      const nextEnd = end + delta
      if (nextEnd <= start || nextEnd > grid.endMinutes) return null
      return { range: { ...range, endMinutes: nextEnd }, days: [...days] }
    }
    if (start + delta < grid.startMinutes || end + delta > grid.endMinutes) return null
    return { range: { ...range, startMinutes: start + delta, endMinutes: end + delta }, days: [...days] }
  }
  const order = [...grid.days].sort((a, b) => a - b)
  const step = direction === 'right' ? 1 : -1
  const moved = days.map((d) => order[order.indexOf(d) + step])
  if (moved.some((d) => d === undefined) || !order.includes(range.day)) return null
  return { range: { ...range, day: order[order.indexOf(range.day) + step] }, days: moved }
}
