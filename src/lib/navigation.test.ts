import { describe, expect, it } from 'vitest'
import type { Activity, DayIndex } from '../types'
import { moveDraft, neighborActivity } from './navigation'

const act = (id: string, day: DayIndex, start: number, end: number): Activity => ({
  id,
  scheduleId: 's',
  scenarioId: 'v',
  categoryId: 'c',
  day,
  startMinutes: start,
  endMinutes: end,
})

const list = [
  act('a', 0, 480, 540),
  act('b', 0, 600, 660),
  act('c', 2, 590, 700),
  act('d', 2, 480, 510),
  act('e', 5, 900, 960),
]
const days: DayIndex[] = [0, 1, 2, 3, 4, 5]

describe('neighborActivity', () => {
  it('sem atual, escolhe a primeira do primeiro dia', () => {
    expect(neighborActivity(list, days, null, 'down')?.id).toBe('a')
  })
  it('↑/↓ andam no mesmo dia', () => {
    expect(neighborActivity(list, days, 'a', 'down')?.id).toBe('b')
    expect(neighborActivity(list, days, 'b', 'up')?.id).toBe('a')
    expect(neighborActivity(list, days, 'b', 'down')).toBeNull()
  })
  it('←/→ pulam dias vazios e preferem a sobreposição', () => {
    expect(neighborActivity(list, days, 'b', 'right')?.id).toBe('c')
    expect(neighborActivity(list, days, 'a', 'right')?.id).toBe('d')
    expect(neighborActivity(list, days, 'c', 'right')?.id).toBe('e')
    expect(neighborActivity(list, days, 'e', 'right')).toBeNull()
    expect(neighborActivity(list, days, 'd', 'left')?.id).toBe('a')
  })
  it('ignora dias fora da grade', () => {
    expect(neighborActivity(list, [0, 1, 3, 4, 5], 'b', 'right')?.id).toBe('e')
  })
})

describe('moveDraft', () => {
  const grid = { days, startMinutes: 480, endMinutes: 1260 }
  const range = { day: 0 as DayIndex, startMinutes: 480, endMinutes: 540 }
  it('↑/↓ movem 30 min mantendo a duração, sem sair do período', () => {
    expect(moveDraft(range, [0], grid, 'down')?.range).toEqual({ day: 0, startMinutes: 510, endMinutes: 570 })
    expect(moveDraft(range, [0], grid, 'up')).toBeNull()
  })
  it('Shift + ↑/↓ muda o fim', () => {
    expect(moveDraft(range, [0], grid, 'down', true)?.range.endMinutes).toBe(570)
    expect(moveDraft(range, [0], grid, 'up', true)?.range.endMinutes).toBe(510)
    expect(moveDraft({ ...range, endMinutes: 510 }, [0], grid, 'up', true)).toBeNull()
  })
  it('←/→ levam todos os dias juntos', () => {
    expect(moveDraft(range, [0, 1], grid, 'right')).toEqual({ range: { ...range, day: 1 }, days: [1, 2] })
    expect(moveDraft(range, [0, 1], grid, 'left')).toBeNull()
  })
})
