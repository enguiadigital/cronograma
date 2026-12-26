import { describe, expect, it } from 'vitest'
import type { Activity, AppData } from '../types'
import { agendaDays } from './agenda'
import { findConflicts } from './conflict'
import {
  addVersion,
  duplicateSchedule,
  mainActivities,
  overwriteRanges,
  removeVersion,
  renameVersion,
  setMainVersion,
} from './operations'
import { defaultGrid } from './time'
import { parseAppData } from './validation'

const activity = (id: string, versionId: string, start: number, end: number): Activity => ({
  id,
  scheduleId: 's',
  versionId,
  categoryId: 'c',
  day: 0,
  startMinutes: start,
  endMinutes: end,
})

/** Um cronograma com duas versões: a principal (v1) e um rascunho (v2), com atividades diferentes. */
const base = (): AppData => ({
  schedules: [
    {
      id: 's',
      name: 'Ana',
      grid: defaultGrid(),
      versions: [
        { id: 'v1', name: 'Versão 1' },
        { id: 'v2', name: 'Rascunho' },
      ],
      mainVersionId: 'v1',
    },
  ],
  categories: [{ id: 'c', name: 'Atendimento', color: '#93c5fd' }],
  activities: [activity('a', 'v1', 480, 540), activity('b', 'v2', 600, 660)],
  appointments: [],
})

let n = 0
const genId = () => `novo-${++n}`

describe('versões do cronograma', () => {
  it('dados de antes das versões ganham a "Versão 1" como principal, com todas as atividades', () => {
    const { schedules, activities } = base()
    const old = {
      ...base(),
      schedules: schedules.map(({ versions: _v, mainVersionId: _m, ...rest }) => rest),
      activities: activities.map(({ versionId: _v, ...rest }) => rest),
    }
    const data = parseAppData(old)
    expect(data.schedules[0].versions).toEqual([{ id: 's:v1', name: 'Versão 1' }])
    expect(data.schedules[0].mainVersionId).toBe('s:v1')
    expect(data.activities.every((a) => a.versionId === 's:v1')).toBe(true)
  })

  it('ida e volta em JSON e rejeita versão inexistente', () => {
    const data = base()
    expect(parseAppData(JSON.parse(JSON.stringify(data)))).toEqual(data)
    const bad = { ...data, activities: [activity('x', 'nenhuma', 480, 540)] }
    expect(() => parseAppData(bad)).toThrow(/versão inexistente/)
  })

  it('o mesmo horário em versões diferentes não é conflito', () => {
    const data = { ...base(), activities: [activity('a', 'v1', 480, 540), activity('b', 'v2', 480, 540)] }
    expect(parseAppData(data).activities).toHaveLength(2)
    expect(
      findConflicts(data.activities, { scheduleId: 's', versionId: 'v2', day: 0, startMinutes: 500, endMinutes: 520 }),
    ).toEqual([data.activities[1]])
    // Abrir espaço numa versão não mexe nas outras.
    const { activities } = overwriteRanges(data.activities, 's', 'v2', [{ day: 0, startMinutes: 480, endMinutes: 540 }])
    expect(activities.map((a) => a.id)).toEqual(['a'])
  })

  it('a agenda usa só a versão principal', () => {
    const range = { start: '2026-12-21', end: '2026-12-21' } // segunda
    const ids = (d: AppData) => agendaDays(d, range)[0].slots.map((s) => s.activityId)
    expect(ids(base())).toEqual(['a'])
    expect(ids(setMainVersion(base(), 's', 'v2'))).toEqual(['b'])
    expect(mainActivities(base()).map((a) => a.id)).toEqual(['a'])
  })

  it('nova versão copia as atividades da versão de origem (outros ids) e não vira a principal', () => {
    const out = addVersion(base(), 's', { id: 'v3', name: 'Versão 3' }, 'v1', genId)
    expect(out.schedules[0].versions.map((v) => v.id)).toEqual(['v1', 'v2', 'v3'])
    expect(out.schedules[0].mainVersionId).toBe('v1')
    const copies = out.activities.filter((a) => a.versionId === 'v3')
    expect(copies).toHaveLength(1)
    expect(copies[0]).toMatchObject({ startMinutes: 480, endMinutes: 540 })
    expect(copies[0].id).not.toBe('a')
  })

  it('renomeia, troca a principal e exclui (menos a principal) com as atividades', () => {
    expect(renameVersion(base(), 's', 'v2', 'Plano B').schedules[0].versions[1].name).toBe('Plano B')
    expect(setMainVersion(base(), 's', 'v2').schedules[0].mainVersionId).toBe('v2')
    expect(setMainVersion(base(), 's', 'nenhuma').schedules[0].mainVersionId).toBe('v1')
    const out = removeVersion(base(), 's', 'v2')
    expect(out.schedules[0].versions.map((v) => v.id)).toEqual(['v1'])
    expect(out.activities.map((a) => a.id)).toEqual(['a'])
    expect(removeVersion(base(), 's', 'v1')).toEqual(base())
  })

  it('duplicar o cronograma copia todas as versões e a principal', () => {
    const copy = { id: 't', name: 'Ana (cópia)', grid: defaultGrid(), versions: [], mainVersionId: '' }
    const out = duplicateSchedule({ ...base(), schedules: [...base().schedules, copy] }, 's', 't', genId)
    const t = out.schedules[1]
    expect(t.versions.map((v) => v.name)).toEqual(['Versão 1', 'Rascunho'])
    expect(t.versions.map((v) => v.id)).not.toContain('v1')
    expect(t.mainVersionId).toBe(t.versions[0].id)
    const own = out.activities.filter((a) => a.scheduleId === 't')
    expect(own.map((a) => a.versionId)).toEqual(t.versions.map((v) => v.id))
  })
})
