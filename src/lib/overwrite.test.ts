import { describe, expect, it } from 'vitest'
import type { Activity } from '../types'
import { overwriteRanges } from './operations'

const act = (id: string, start: number, end: number, day: Activity['day'] = 0): Activity => ({
  id,
  scheduleId: 's1',
  scenarioId: 'v',
  categoryId: 'c',
  day,
  startMinutes: start,
  endMinutes: end,
})
let n = 0
const genId = () => `novo${++n}`

describe('overwriteRanges', () => {
  it('exclui a atividade coberta por inteiro', () => {
    const { activities, effects } = overwriteRanges([act('a', 540, 600)], 's1', 'v', [
      { day: 0, startMinutes: 480, endMinutes: 660 },
    ])
    expect(activities).toEqual([])
    expect(effects.map((e) => e.effect)).toEqual(['removed'])
  })

  it('encurta a atividade sobreposta numa das pontas', () => {
    const start = overwriteRanges([act('a', 540, 660)], 's1', 'v', [{ day: 0, startMinutes: 480, endMinutes: 600 }])
    expect(start.activities).toEqual([act('a', 600, 660)])
    expect(start.effects[0].effect).toBe('trimmed')
    const end = overwriteRanges([act('a', 540, 660)], 's1', 'v', [{ day: 0, startMinutes: 600, endMinutes: 720 }])
    expect(end.activities).toEqual([act('a', 540, 600)])
  })

  it('divide a atividade quando a nova fica no meio', () => {
    n = 0
    const { activities, effects } = overwriteRanges(
      [act('a', 480, 720)],
      's1',
      'v',
      [{ day: 0, startMinutes: 540, endMinutes: 600 }],
      new Set(),
      genId,
    )
    expect(activities).toEqual([act('a', 480, 540), act('novo1', 600, 720)])
    expect(effects[0].effect).toBe('split')
  })

  it('não mexe em outros dias, outros cronogramas nem nas mantidas', () => {
    const list = [act('a', 540, 600, 1), { ...act('b', 540, 600), scheduleId: 's2' }, act('c', 540, 600)]
    const { activities, effects } = overwriteRanges(
      list,
      's1',
      'v',
      [{ day: 0, startMinutes: 540, endMinutes: 600 }],
      new Set(['c']),
    )
    expect(activities).toEqual(list)
    expect(effects).toEqual([])
  })
})
