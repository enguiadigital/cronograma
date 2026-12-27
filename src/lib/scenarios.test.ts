import { describe, expect, it } from 'vitest'
import type { Activity, AppData } from '../types'
import { agendaDays } from './agenda'
import { findConflicts } from './conflict'
import {
  addScenario,
  duplicateSchedule,
  mainActivities,
  overwriteRanges,
  removeScenario,
  renameScenario,
  setMainScenario,
} from './operations'
import { defaultGrid } from './time'
import { parseAppData } from './validation'

const activity = (id: string, scenarioId: string, start: number, end: number): Activity => ({
  id,
  scheduleId: 's',
  scenarioId,
  categoryId: 'c',
  day: 0,
  startMinutes: start,
  endMinutes: end,
})

/** Um cronograma com dois cenários: o principal (v1) e um rascunho (v2), com atividades diferentes. */
const base = (): AppData => ({
  schedules: [
    {
      id: 's',
      name: 'Ana',
      grid: defaultGrid(),
      scenarios: [
        { id: 'v1', name: 'Cenário 1' },
        { id: 'v2', name: 'Rascunho' },
      ],
      mainScenarioId: 'v1',
    },
  ],
  categories: [{ id: 'c', name: 'Atendimento', color: '#93c5fd' }],
  activities: [activity('a', 'v1', 480, 540), activity('b', 'v2', 600, 660)],
  appointments: [],
})

let n = 0
const genId = () => `novo-${++n}`

describe('cenários do cronograma', () => {
  it('dados de antes dos cenários ganham o "Cenário 1" como principal, com todas as atividades', () => {
    const { schedules, activities } = base()
    const old = {
      ...base(),
      schedules: schedules.map(({ scenarios: _v, mainScenarioId: _m, ...rest }) => rest),
      activities: activities.map(({ scenarioId: _v, ...rest }) => rest),
    }
    const data = parseAppData(old)
    expect(data.schedules[0].scenarios).toEqual([{ id: 's:v1', name: 'Cenário 1' }])
    expect(data.schedules[0].mainScenarioId).toBe('s:v1')
    expect(data.activities.every((a) => a.scenarioId === 's:v1')).toBe(true)
  })

  it('ida e volta em JSON e rejeita cenário inexistente', () => {
    const data = base()
    expect(parseAppData(JSON.parse(JSON.stringify(data)))).toEqual(data)
    const bad = { ...data, activities: [activity('x', 'nenhuma', 480, 540)] }
    expect(() => parseAppData(bad)).toThrow(/cenário inexistente/)
  })

  it('carrega dados salvos com os nomes antigos dos campos (versions, mainVersionId, versionId)', () => {
    const data = base()
    const old = {
      ...data,
      schedules: data.schedules.map(({ scenarios, mainScenarioId, ...rest }) => ({
        ...rest,
        versions: scenarios,
        mainVersionId: mainScenarioId,
      })),
      activities: data.activities.map(({ scenarioId, ...rest }) => ({ ...rest, versionId: scenarioId })),
    }
    expect(parseAppData(JSON.parse(JSON.stringify(old)))).toEqual(data)
  })

  it('os nomes padrão antigos ("Versão N") viram "Cenário N"; os escolhidos ficam', () => {
    const data = base()
    data.schedules[0].scenarios = [
      { id: 'v1', name: 'Versão 1' },
      { id: 'v2', name: 'Versão de julho' },
    ]
    expect(parseAppData(data).schedules[0].scenarios.map((v) => v.name)).toEqual(['Cenário 1', 'Versão de julho'])
  })

  it('o mesmo horário em cenários diferentes não é conflito', () => {
    const data = { ...base(), activities: [activity('a', 'v1', 480, 540), activity('b', 'v2', 480, 540)] }
    expect(parseAppData(data).activities).toHaveLength(2)
    expect(
      findConflicts(data.activities, { scheduleId: 's', scenarioId: 'v2', day: 0, startMinutes: 500, endMinutes: 520 }),
    ).toEqual([data.activities[1]])
    // Abrir espaço num cenário não mexe nos outros.
    const { activities } = overwriteRanges(data.activities, 's', 'v2', [{ day: 0, startMinutes: 480, endMinutes: 540 }])
    expect(activities.map((a) => a.id)).toEqual(['a'])
  })

  it('a agenda usa só o cenário principal', () => {
    const range = { start: '2026-12-21', end: '2026-12-21' } // segunda
    const ids = (d: AppData) => agendaDays(d, range)[0].slots.map((s) => s.activityId)
    expect(ids(base())).toEqual(['a'])
    expect(ids(setMainScenario(base(), 's', 'v2'))).toEqual(['b'])
    expect(mainActivities(base()).map((a) => a.id)).toEqual(['a'])
  })

  it('novo cenário copia as atividades do cenário de origem (outros ids) e não vira o principal', () => {
    const out = addScenario(base(), 's', { id: 'v3', name: 'Cenário 3' }, 'v1', genId)
    expect(out.schedules[0].scenarios.map((v) => v.id)).toEqual(['v1', 'v2', 'v3'])
    expect(out.schedules[0].mainScenarioId).toBe('v1')
    const copies = out.activities.filter((a) => a.scenarioId === 'v3')
    expect(copies).toHaveLength(1)
    expect(copies[0]).toMatchObject({ startMinutes: 480, endMinutes: 540 })
    expect(copies[0].id).not.toBe('a')
  })

  it('renomeia, troca o principal e exclui (menos o principal) com as atividades', () => {
    expect(renameScenario(base(), 's', 'v2', 'Plano B').schedules[0].scenarios[1].name).toBe('Plano B')
    expect(setMainScenario(base(), 's', 'v2').schedules[0].mainScenarioId).toBe('v2')
    expect(setMainScenario(base(), 's', 'nenhuma').schedules[0].mainScenarioId).toBe('v1')
    const out = removeScenario(base(), 's', 'v2')
    expect(out.schedules[0].scenarios.map((v) => v.id)).toEqual(['v1'])
    expect(out.activities.map((a) => a.id)).toEqual(['a'])
    expect(removeScenario(base(), 's', 'v1')).toEqual(base())
  })

  it('duplicar o cronograma copia todos os cenários e o principal', () => {
    const copy = { id: 't', name: 'Ana (cópia)', grid: defaultGrid(), scenarios: [], mainScenarioId: '' }
    const out = duplicateSchedule({ ...base(), schedules: [...base().schedules, copy] }, 's', 't', genId)
    const t = out.schedules[1]
    expect(t.scenarios.map((v) => v.name)).toEqual(['Cenário 1', 'Rascunho'])
    expect(t.scenarios.map((v) => v.id)).not.toContain('v1')
    expect(t.mainScenarioId).toBe(t.scenarios[0].id)
    const own = out.activities.filter((a) => a.scheduleId === 't')
    expect(own.map((a) => a.scenarioId)).toEqual(t.scenarios.map((v) => v.id))
  })
})
