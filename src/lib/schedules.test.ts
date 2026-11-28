import { describe, expect, it } from 'vitest'
import { createDefaultData, createEmptyData } from '../data/defaults'
import type { RootData } from '../types'
import {
  addSchedule,
  findSchedule,
  removeSchedule,
  renameSchedule,
  setScheduleColor,
  uniqueScheduleName,
  updateScheduleData,
} from './schedules'

const root = (): RootData => ({
  schedules: [
    { id: 'a', name: 'Escola A', data: createDefaultData() },
    { id: 'b', name: 'Escola B', data: createEmptyData() },
  ],
})

describe('cronogramas', () => {
  it('encontra o cronograma atual ou cai no primeiro', () => {
    expect(findSchedule(root(), 'b')?.name).toBe('Escola B')
    expect(findSchedule(root(), 'x')?.name).toBe('Escola A')
    expect(findSchedule({ schedules: [] }, 'x')).toBeUndefined()
  })

  it('altera só os dados do cronograma indicado', () => {
    const r = root()
    const next = updateScheduleData(r, 'b', (d) => ({ ...d, agendas: [{ id: 's', name: 'Novo' }] }))
    expect(next.schedules[1].data.agendas).toEqual([{ id: 's', name: 'Novo' }])
    expect(next.schedules[0]).toBe(r.schedules[0])
  })

  it('não cria mudança quando a receita não altera nada', () => {
    const r = root()
    expect(updateScheduleData(r, 'a', (d) => d)).toBe(r)
    expect(renameSchedule(r, 'a', 'Escola A')).toBe(r)
  })

  it('adiciona, renomeia e remove (inclusive o último)', () => {
    let r = addSchedule(root(), { id: 'c', name: 'C', data: createEmptyData() })
    r = renameSchedule(r, 'c', 'Cursinho')
    expect(r.schedules.map((w) => w.name)).toEqual(['Escola A', 'Escola B', 'Cursinho'])
    r = removeSchedule(removeSchedule(r, 'a'), 'b')
    expect(r.schedules.map((w) => w.id)).toEqual(['c'])
    expect(removeSchedule(r, 'c').schedules).toEqual([])
    expect(removeSchedule(r, 'inexistente')).toBe(r)
  })

  it('define e remove a cor', () => {
    const r = setScheduleColor(root(), 'a', 'blue')
    expect(r.schedules[0].color).toBe('blue')
    expect(setScheduleColor(r, 'a', 'blue')).toBe(r)
    expect(setScheduleColor(r, 'a', undefined).schedules[0]).not.toHaveProperty('color')
  })

  it('gera nomes sem repetir', () => {
    expect(uniqueScheduleName(root(), 'Escola A')).toBe('Escola A 2')
    expect(uniqueScheduleName(root(), 'Novo')).toBe('Novo')
  })

  it('cronograma novo começa sem agendas e sem categorias', () => {
    const d = createEmptyData()
    expect(d.agendas).toEqual([])
    expect(d.activities).toEqual([])
    expect(d.activityTypes).toEqual([])
  })
})
