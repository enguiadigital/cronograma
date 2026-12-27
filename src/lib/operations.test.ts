import { describe, expect, it } from 'vitest'
import { defaultGrid } from './time'
import type { AppData, Activity } from '../types'
import { addCategory, duplicateSchedule, minutesByCategory, removeSchedule, replaceCategories } from './operations'
import { CATEGORY_COLORS, nextCategoryColor } from './palette'

const activity = (
  id: string,
  scheduleId: string,
  day: Activity['day'],
  start: number,
  end: number,
  categoryId = 'atendimento',
): Activity => ({ id, scheduleId, scenarioId: 'v', categoryId, day, startMinutes: start, endMinutes: end })

const base = (): AppData => ({
  schedules: [
    { id: 't1', name: 'Ana', grid: defaultGrid(), scenarios: [{ id: 'v', name: 'Cenário 1' }], mainScenarioId: 'v' },
    { id: 't2', name: 'Bruno', grid: defaultGrid(), scenarios: [{ id: 'v', name: 'Cenário 1' }], mainScenarioId: 'v' },
  ],
  categories: [
    { id: 'atendimento', name: 'Atendimento', color: '#2563eb' },
    { id: 'reuniao', name: 'Reunião', color: '#7c3aed' },
  ],
  activities: [
    activity('a', 't1', 0, 480, 540),
    activity('b', 't1', 0, 600, 660, 'reuniao'),
    activity('c', 't1', 2, 480, 510),
    activity('d', 't2', 1, 480, 540),
  ],
  appointments: [],
})

let n = 0
const genId = () => `new-${++n}`

describe('duplicateSchedule', () => {
  it('substitui o cronograma do destino por uma cópia', () => {
    const out = duplicateSchedule(base(), 't1', 't2', genId)
    const t2 = out.activities.filter((a) => a.scheduleId === 't2')
    expect(t2).toHaveLength(3)
    expect(t2.some((a) => a.id === 'd')).toBe(false)
    expect(new Set(t2.map((a) => a.id)).size).toBe(3)
    expect(out.activities.filter((a) => a.scheduleId === 't1')).toHaveLength(3)
  })
})

describe('remoções', () => {
  it('removeSchedule remove também as atividades', () => {
    const out = removeSchedule(base(), 't1')
    expect(out.schedules.map((a) => a.id)).toEqual(['t2'])
    expect(out.activities.map((a) => a.id)).toEqual(['d'])
  })

  it('replaceCategories remove atividades de categorias excluídas', () => {
    const out = replaceCategories(base(), [{ id: 'atendimento', name: 'Atendimento', color: '#000000' }])
    expect(out.activities.some((a) => a.categoryId === 'reuniao')).toBe(false)
  })
})

describe('minutesByCategory', () => {
  it('soma minutos por categoria de um cronograma', () => {
    const totals = minutesByCategory(base().activities.filter((a) => a.scheduleId === 't1'))
    expect(totals.get('atendimento')).toBe(90)
    expect(totals.get('reuniao')).toBe(60)
  })
})

describe('addCategory / nextCategoryColor', () => {
  it('acrescenta a categoria ao fim sem mexer nas atividades', () => {
    const data = base()
    const next = addCategory(data, { id: 'novo', name: 'Plantão', color: '#fff000' })
    expect(next.categories.at(-1)).toEqual({ id: 'novo', name: 'Plantão', color: '#fff000' })
    expect(next.categories).toHaveLength(data.categories.length + 1)
    expect(next.activities).toBe(data.activities)
  })

  it('escolhe a primeira cor da paleta ainda não usada', () => {
    expect(nextCategoryColor([])).toBe(CATEGORY_COLORS[0].hex)
    expect(nextCategoryColor([{ color: CATEGORY_COLORS[0].hex }])).toBe(CATEGORY_COLORS[1].hex)
  })
})
