import { describe, expect, it } from 'vitest'
import type { Activity } from '../types'
import { findConflicts, isWithinBounds, rangesOverlap, validateActivity } from './conflict'

const activity = (id: string, day: Activity['day'], start: number, end: number, scheduleId = 't1'): Activity => ({
  id,
  scheduleId,
  scenarioId: 'v',
  categoryId: 'atendimento',
  day,
  startMinutes: start,
  endMinutes: end,
})

describe('rangesOverlap', () => {
  const r = (startMinutes: number, endMinutes: number) => ({ startMinutes, endMinutes })

  it('detecta sobreposição parcial', () => {
    expect(rangesOverlap(r(480, 540), r(510, 570))).toBe(true)
    expect(rangesOverlap(r(510, 570), r(480, 540))).toBe(true)
  })

  it('detecta um intervalo contido no outro', () => {
    expect(rangesOverlap(r(480, 600), r(510, 540))).toBe(true)
    expect(rangesOverlap(r(510, 540), r(480, 600))).toBe(true)
  })

  it('detecta intervalos idênticos', () => {
    expect(rangesOverlap(r(480, 540), r(480, 540))).toBe(true)
  })

  it('intervalos que apenas se encostam NÃO se sobrepõem', () => {
    expect(rangesOverlap(r(480, 540), r(540, 600))).toBe(false)
    expect(rangesOverlap(r(540, 600), r(480, 540))).toBe(false)
  })

  it('intervalos separados não se sobrepõem', () => {
    expect(rangesOverlap(r(480, 510), r(600, 630))).toBe(false)
  })
})

describe('findConflicts', () => {
  const activities = [
    activity('a', 0, 480, 540),
    activity('b', 0, 600, 660),
    activity('c', 1, 480, 540),
    activity('d', 0, 480, 540, 't2'),
  ]

  it('encontra conflitos no mesmo dia e mesmo cronograma', () => {
    const c = findConflicts(activities, {
      scheduleId: 't1',
      scenarioId: 'v',
      day: 0,
      startMinutes: 510,
      endMinutes: 630,
    })
    expect(c.map((a) => a.id).sort()).toEqual(['a', 'b'])
  })

  it('ignora outros dias', () => {
    expect(
      findConflicts(activities, { scheduleId: 't1', scenarioId: 'v', day: 2, startMinutes: 480, endMinutes: 540 }),
    ).toHaveLength(0)
  })

  it('ignora outros cronogramas', () => {
    const c = findConflicts(activities, {
      scheduleId: 't2',
      scenarioId: 'v',
      day: 0,
      startMinutes: 600,
      endMinutes: 660,
    })
    expect(c).toEqual([])
  })

  it('ignora a própria atividade (ao mover/redimensionar)', () => {
    expect(
      findConflicts(activities, { scheduleId: 't1', scenarioId: 'v', day: 0, startMinutes: 480, endMinutes: 570 }, 'a'),
    ).toHaveLength(0)
    expect(
      findConflicts(activities, { scheduleId: 't1', scenarioId: 'v', day: 0, startMinutes: 480, endMinutes: 630 }, 'a'),
    ).toHaveLength(1)
  })

  it('permite encostar em atividades vizinhas', () => {
    expect(
      findConflicts(activities, { scheduleId: 't1', scenarioId: 'v', day: 0, startMinutes: 540, endMinutes: 600 }),
    ).toHaveLength(0)
  })
})

describe('limites e alinhamento', () => {
  it('isWithinBounds', () => {
    expect(isWithinBounds({ startMinutes: 480, endMinutes: 1260 })).toBe(true)
    expect(isWithinBounds({ startMinutes: 450, endMinutes: 540 })).toBe(false) // antes das 08:00
    expect(isWithinBounds({ startMinutes: 1230, endMinutes: 1290 })).toBe(false) // depois das 21:00
    expect(isWithinBounds({ startMinutes: 540, endMinutes: 540 })).toBe(false) // duração zero
  })
})

describe('validateActivity', () => {
  const activities = [activity('a', 0, 480, 540)]

  it('aceita uma atividade válida', () => {
    expect(
      validateActivity(activities, { scheduleId: 't1', scenarioId: 'v', day: 0, startMinutes: 540, endMinutes: 600 }),
    ).toBeNull()
  })

  it('aceita horários livres (fora da meia hora)', () => {
    expect(
      validateActivity(activities, { scheduleId: 't1', scenarioId: 'v', day: 0, startMinutes: 547, endMinutes: 625 }),
    ).toBeNull()
  })

  it('rejeita conflito', () => {
    expect(
      validateActivity(activities, { scheduleId: 't1', scenarioId: 'v', day: 0, startMinutes: 510, endMinutes: 600 }),
    ).toMatch(/Conflito/)
  })

  it('rejeita fora da grade', () => {
    expect(
      validateActivity(activities, { scheduleId: 't1', scenarioId: 'v', day: 1, startMinutes: 1200, endMinutes: 1290 }),
    ).toMatch(/08:00 e 21:00/)
  })
})
