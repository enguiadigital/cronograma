import { describe, expect, it } from 'vitest'
import type { AppData } from '../types'
import { duplicateSchedule, setScheduleShare, upsertSchedule } from './operations'
import { buildSharedSchedule, parseSharedSchedule, shareUrl } from './share'
import { defaultGrid } from './time'
import { parseAppData } from './validation'

const data: AppData = {
  schedules: [
    {
      id: 's1',
      name: 'Ana',
      grid: defaultGrid(),
      scenarios: [
        { id: 's1:v1', name: 'Cenário 1' },
        { id: 's1:v2', name: 'Cenário 2' },
      ],
      mainScenarioId: 's1:v1',
    },
    {
      id: 's2',
      name: 'Bia',
      grid: defaultGrid(),
      scenarios: [{ id: 's2:v1', name: 'Cenário 1' }],
      mainScenarioId: 's2:v1',
    },
  ],
  categories: [{ id: 'c1', name: 'Atendimento', color: '#c4b5fd' }],
  activities: [
    { id: 'a2', scheduleId: 's1', scenarioId: 's1:v1', categoryId: 'c1', day: 1, startMinutes: 600, endMinutes: 660 },
    { id: 'a1', scheduleId: 's1', scenarioId: 's1:v1', categoryId: 'c1', day: 0, startMinutes: 480, endMinutes: 540 },
    { id: 'a3', scheduleId: 's1', scenarioId: 's1:v2', categoryId: 'c1', day: 0, startMinutes: 480, endMinutes: 540 },
    { id: 'a4', scheduleId: 's2', scenarioId: 's2:v1', categoryId: 'c1', day: 0, startMinutes: 480, endMinutes: 540 },
  ],
  appointments: [
    {
      id: 'p1',
      date: '2026-12-29',
      startMinutes: 480,
      endMinutes: 540,
      scheduleId: 's1',
      title: 'Consulta',
      mode: 'online',
    },
    { id: 'p2', date: '2026-12-29', startMinutes: 480, endMinutes: 540, scheduleId: 's2', title: 'De outra pessoa' },
  ],
}

describe('compartilhar por link', () => {
  it('a cópia pública tem só o cenário principal, as categorias usadas e os agendamentos do cronograma', () => {
    const shared = buildSharedSchedule(setScheduleShare(data, 's1', 'abc'), 's1', 'u1')!
    expect(shared.ownerUid).toBe('u1')
    expect(shared.schedule.name).toBe('Ana')
    expect(shared.schedule).not.toHaveProperty('shareId')
    expect(shared.schedule.scenarios.map((v) => v.id)).toEqual(['s1:v1'])
    expect(shared.activities.map((a) => a.id)).toEqual(['a2', 'a1'])
    expect(shared.categories.map((c) => c.id)).toEqual(['c1'])
    expect(shared.appointments.map((a) => a.title)).toEqual(['Consulta'])
    expect(buildSharedSchedule(data, 'nenhum', 'u1')).toBeNull()
  })

  it('lê a cópia pública com a validação dos dados; formato inválido ou antigo: null', () => {
    const shared = buildSharedSchedule(data, 's1', 'u1')!
    const parsed = parseSharedSchedule(JSON.parse(JSON.stringify(shared)))!
    expect(parsed.ownerUid).toBe('u1')
    expect(parsed.data.schedules).toHaveLength(1)
    expect(parsed.data.activities).toHaveLength(2)
    expect(parsed.data.appointments.map((a) => a.id)).toEqual(['p1'])
    // Atividade com uma categoria que não veio: inválido.
    expect(parseSharedSchedule({ ...shared, categories: [] })).toBeNull()
    expect(parseSharedSchedule(null)).toBeNull()
    expect(parseSharedSchedule({ name: 'x', grid: defaultGrid(), activities: [], appointments: [] })).toBeNull()
  })

  it('liga e desliga o compartilhamento, e o id é guardado nos dados', () => {
    const shared = setScheduleShare(data, 's1', 'abc')
    expect(shared.schedules[0].shareId).toBe('abc')
    expect(parseAppData(JSON.parse(JSON.stringify(shared))).schedules[0].shareId).toBe('abc')
    const stopped = setScheduleShare(shared, 's1', undefined)
    expect(stopped.schedules[0]).not.toHaveProperty('shareId')
  })

  it('duplicar um cronograma compartilhado não compartilha a cópia', () => {
    const shared = setScheduleShare(data, 's1', 'abc')
    const copy = { id: 's3', name: 'Ana (cópia)', grid: defaultGrid(), scenarios: [], mainScenarioId: '' }
    const next = duplicateSchedule(upsertSchedule(shared, copy), 's1', 's3')
    expect(next.schedules.find((s) => s.id === 's3')).not.toHaveProperty('shareId')
  })

  it('monta o endereço do link dentro do caminho do app', () => {
    expect(shareUrl('abc', 'https://exemplo.github.io', '/cronograma/')).toBe(
      'https://exemplo.github.io/cronograma/s/abc',
    )
    expect(shareUrl('abc', 'http://localhost:5173', '/')).toBe('http://localhost:5173/s/abc')
  })
})
