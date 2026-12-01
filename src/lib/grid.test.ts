import { describe, expect, it } from 'vitest'
import { createDefaultData } from '../data/defaults'
import type { GridSettings, Activity } from '../types'
import { fitsGrid, validateActivity } from './conflict'
import { applyScheduleGrid, activitiesOutsideGrid, setScheduleColor } from './operations'
import { DEFAULT_GRID, cellAtOffset, defaultGrid, rowCount, todayIndex } from './time'
import { parseAppData } from './validation'

const activity = (id: string, day: Activity['day'], start: number, end: number, scheduleId = 't1'): Activity => ({
  id,
  scheduleId,
  categoryId: 'atendimento',
  day,
  startMinutes: start,
  endMinutes: end,
})

const weekdays7to12: GridSettings = { days: [0, 1, 2, 3, 4], startMinutes: 420, endMinutes: 720 }

describe('grade padrão', () => {
  it('é segunda a sábado, das 08:00 às 21:00 (26 linhas)', () => {
    expect(DEFAULT_GRID).toEqual({ days: [0, 1, 2, 3, 4, 5], startMinutes: 480, endMinutes: 1260 })
    expect(rowCount(DEFAULT_GRID)).toBe(26)
  })

  it('cronograma novo usa a grade padrão (uma cópia)', () => {
    const grid = defaultGrid()
    expect(grid).toEqual(DEFAULT_GRID)
    expect(grid.days).not.toBe(DEFAULT_GRID.days)
  })

  it('cronograma sem grade é rejeitado', () => {
    const data = createDefaultData()
    const schedules = data.schedules.map(({ grid: _grid, ...rest }) => rest)
    expect(() => parseAppData({ ...data, schedules })).toThrow(/Grade ausente/)
  })
})

describe('fitsGrid / validateActivity com grade', () => {
  it('respeita dias habilitados e o período', () => {
    expect(fitsGrid(activity('a', 0, 420, 480), weekdays7to12)).toBe(true)
    expect(fitsGrid(activity('a', 5, 480, 540), weekdays7to12)).toBe(false) // sábado desabilitado
    expect(fitsGrid(activity('a', 0, 690, 750), weekdays7to12)).toBe(false) // passa das 12:00
  })

  it('mensagens usam o período configurado', () => {
    const base = { scheduleId: 't1' }
    expect(validateActivity([], { ...base, day: 5, startMinutes: 480, endMinutes: 540 }, undefined, weekdays7to12)).toMatch(/Sábado/)
    expect(validateActivity([], { ...base, day: 0, startMinutes: 690, endMinutes: 750 }, undefined, weekdays7to12)).toMatch(
      /07:00 e 12:00/,
    )
    expect(validateActivity([], { ...base, day: 6, startMinutes: 420, endMinutes: 450 }, undefined, { ...weekdays7to12, days: [6] })).toBeNull()
  })
})

describe('applyScheduleGrid', () => {
  it('muda só a grade do cronograma, remove as atividades dele que ficam de fora e ordena os dias', () => {
    const data = {
      ...createDefaultData(),
      schedules: [
        { id: 't1', name: 'Ana', grid: defaultGrid() },
        { id: 't2', name: 'Bruno', grid: defaultGrid() },
      ],
      activities: [
        activity('in', 0, 480, 540),
        activity('sab', 5, 480, 540),
        activity('tarde', 1, 690, 780),
        activity('outra', 5, 480, 540, 't2'),
      ],
    }
    const grid = { ...weekdays7to12, days: [4, 0, 2, 1, 3] as GridSettings['days'] }
    const own = data.activities.filter((a) => a.scheduleId === 't1')
    expect(activitiesOutsideGrid(own, grid).map((a) => a.id)).toEqual(['sab', 'tarde'])
    const out = applyScheduleGrid(data, 't1', grid)
    expect(out.activities.map((a) => a.id)).toEqual(['in', 'outra'])
    expect(out.schedules[0]).toEqual({ id: 't1', name: 'Ana', grid: { days: [0, 1, 2, 3, 4], startMinutes: 420, endMinutes: 720 } })
    expect(out.schedules[1]).toEqual(data.schedules[1])
  })
})

describe('setScheduleColor', () => {
  it('define e tira o tema só do cronograma indicado', () => {
    const data = { ...createDefaultData(), schedules: [{ id: 't1', name: 'Ana', grid: defaultGrid() }, { id: 't2', name: 'Bruno', grid: defaultGrid() }] }
    const blue = setScheduleColor(data, 't1', 'blue')
    expect(blue.schedules[0].color).toBe('blue')
    expect(blue.schedules[1]).toBe(data.schedules[1])
    expect(setScheduleColor(blue, 't1', 'blue')).toBe(blue) // sem mudança: mesmo objeto (sem passo de desfazer)
    expect(setScheduleColor(blue, 't1', undefined).schedules[0]).not.toHaveProperty('color')
  })
})

describe('parseAppData com grade', () => {
  // Dados de exemplo com outra grade no cronograma.
  const withGrid = (grid: unknown, activities = createDefaultData().activities) => {
    const data = createDefaultData()
    return { ...data, schedules: data.schedules.map((a) => ({ ...a, grid })), activities }
  }

  it('rejeita grade inválida e atividades fora da grade do cronograma delas', () => {
    expect(() => parseAppData(withGrid({ days: [], startMinutes: 480, endMinutes: 600 }))).toThrow(/pelo menos um dia/)
    expect(() => parseAppData(withGrid({ days: [0], startMinutes: 600, endMinutes: 480 }))).toThrow(/período/)
    expect(() => parseAppData(withGrid({ days: [0], startMinutes: 485, endMinutes: 600 }))).toThrow(/período/)
    expect(() => parseAppData(withGrid({ ...DEFAULT_GRID, days: [0] }))).toThrow(/não está entre os dias/)
    expect(() => parseAppData(withGrid({ ...DEFAULT_GRID, endMinutes: 600 }))).toThrow(/fora de/)
  })

  it('aceita domingo e período até 24:00', () => {
    const parsed = parseAppData(withGrid({ days: [6, 0], startMinutes: 0, endMinutes: 1440 }, []))
    expect(parsed.schedules[0].grid).toEqual({ days: [0, 6], startMinutes: 0, endMinutes: 1440 })
  })
})

describe('tempo com período configurado', () => {
  it('cellAtOffset usa início e fim do período', () => {
    expect(cellAtOffset(0, 30, 420, 720)).toBe(420)
    expect(cellAtOffset(30 * 100, 30, 420, 720)).toBe(690)
  })

  it('todayIndex: domingo é 6', () => {
    expect(todayIndex(new Date(2026, 10, 29))).toBe(6) // domingo
    expect(todayIndex(new Date(2026, 10, 23))).toBe(0) // segunda
  })
})
