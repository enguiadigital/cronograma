import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS } from './time'
import type { AppData, Activity } from '../types'
import { addActivityType, duplicateAgenda, minutesByType, removeAgenda, replaceActivityTypes } from './operations'
import { ACTIVITY_TYPE_COLORS, nextActivityTypeColor } from './palette'

const activity = (id: string, agendaId: string, day: Activity['day'], start: number, end: number, typeId = 'aula'): Activity => ({
  id,
  agendaId,
  typeId,
  day,
  startMinutes: start,
  endMinutes: end,
})

const base = (): AppData => ({
  agendas: [
    { id: 't1', name: 'Ana' },
    { id: 't2', name: 'Bruno' },
  ],
  activityTypes: [
    { id: 'aula', name: 'Aula', color: '#2563eb' },
    { id: 'reuniao', name: 'Reunião', color: '#7c3aed' },
  ],
  activities: [activity('a', 't1', 0, 480, 540), activity('b', 't1', 0, 600, 660, 'reuniao'), activity('c', 't1', 2, 480, 510), activity('d', 't2', 1, 480, 540)],
  settings: DEFAULT_SETTINGS,
})

let n = 0
const genId = () => `new-${++n}`

describe('duplicateAgenda', () => {
  it('substitui a agenda do destino por uma cópia', () => {
    const out = duplicateAgenda(base(), 't1', 't2', genId)
    const t2 = out.activities.filter((s) => s.agendaId === 't2')
    expect(t2).toHaveLength(3)
    expect(t2.some((s) => s.id === 'd')).toBe(false)
    expect(new Set(t2.map((s) => s.id)).size).toBe(3)
    expect(out.activities.filter((s) => s.agendaId === 't1')).toHaveLength(3)
  })
})

describe('remoções', () => {
  it('removeAgenda remove também as atividades', () => {
    const out = removeAgenda(base(), 't1')
    expect(out.agendas.map((t) => t.id)).toEqual(['t2'])
    expect(out.activities.map((s) => s.id)).toEqual(['d'])
  })

  it('replaceActivityTypes remove atividades de tipos excluídos', () => {
    const out = replaceActivityTypes(base(), [{ id: 'aula', name: 'Aula', color: '#000000' }])
    expect(out.activities.some((s) => s.typeId === 'reuniao')).toBe(false)
  })
})

describe('minutesByType', () => {
  it('soma minutos por tipo de uma agenda', () => {
    const totals = minutesByType(base().activities, 't1')
    expect(totals.get('aula')).toBe(90)
    expect(totals.get('reuniao')).toBe(60)
  })
})

describe('addActivityType / nextActivityTypeColor', () => {
  it('acrescenta o tipo ao fim sem mexer nas atividades', () => {
    const data = base()
    const next = addActivityType(data, { id: 'novo', name: 'Plantão', color: '#fff000' })
    expect(next.activityTypes.at(-1)).toEqual({ id: 'novo', name: 'Plantão', color: '#fff000' })
    expect(next.activityTypes).toHaveLength(data.activityTypes.length + 1)
    expect(next.activities).toBe(data.activities)
  })

  it('escolhe a primeira cor da paleta ainda não usada', () => {
    expect(nextActivityTypeColor([])).toBe(ACTIVITY_TYPE_COLORS[0].hex)
    expect(nextActivityTypeColor([{ color: ACTIVITY_TYPE_COLORS[0].hex }])).toBe(ACTIVITY_TYPE_COLORS[1].hex)
  })
})
