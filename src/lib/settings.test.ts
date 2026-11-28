import { describe, expect, it } from 'vitest'
import { createDefaultData } from '../data/defaults'
import type { ScheduleSettings, Activity } from '../types'
import { fitsSettings, validateActivity } from './conflict'
import { applySettings, activitiesOutsideSettings } from './operations'
import { DEFAULT_SETTINGS, cellAtOffset, rowCount, todayIndex } from './time'
import { parseAppData } from './validation'

const activity = (id: string, day: Activity['day'], start: number, end: number): Activity => ({
  id,
  agendaId: 't1',
  typeId: 'aula',
  day,
  startMinutes: start,
  endMinutes: end,
})

const weekdays7to12: ScheduleSettings = { days: [0, 1, 2, 3, 4], startMinutes: 420, endMinutes: 720 }

describe('configuração padrão', () => {
  it('é segunda a sábado, das 08:00 às 21:00 (26 linhas)', () => {
    expect(DEFAULT_SETTINGS).toEqual({ days: [0, 1, 2, 3, 4, 5], startMinutes: 480, endMinutes: 1260 })
    expect(rowCount(DEFAULT_SETTINGS)).toBe(26)
  })

  it('dados antigos sem configuração recebem a padrão', () => {
    const { settings, ...old } = createDefaultData()
    expect(settings).toEqual(DEFAULT_SETTINGS)
    expect(parseAppData(JSON.parse(JSON.stringify(old))).settings).toEqual(DEFAULT_SETTINGS)
  })
})

describe('fitsSettings / validateActivity com configuração', () => {
  it('respeita dias habilitados e o período', () => {
    expect(fitsSettings(activity('a', 0, 420, 480), weekdays7to12)).toBe(true)
    expect(fitsSettings(activity('a', 5, 480, 540), weekdays7to12)).toBe(false) // sábado desabilitado
    expect(fitsSettings(activity('a', 0, 690, 750), weekdays7to12)).toBe(false) // passa das 12:00
  })

  it('mensagens usam o período configurado', () => {
    const base = { agendaId: 't1' }
    expect(validateActivity([], { ...base, day: 5, startMinutes: 480, endMinutes: 540 }, undefined, weekdays7to12)).toMatch(/Sábado/)
    expect(validateActivity([], { ...base, day: 0, startMinutes: 690, endMinutes: 750 }, undefined, weekdays7to12)).toMatch(
      /07:00 e 12:00/,
    )
    expect(validateActivity([], { ...base, day: 6, startMinutes: 420, endMinutes: 450 }, undefined, { ...weekdays7to12, days: [6] })).toBeNull()
  })
})

describe('applySettings', () => {
  it('remove atividades que ficam de fora e ordena os dias', () => {
    const data = { ...createDefaultData(), activities: [activity('in', 0, 480, 540), activity('sab', 5, 480, 540), activity('tarde', 1, 690, 780)] }
    const settings = { ...weekdays7to12, days: [4, 0, 2, 1, 3] as ScheduleSettings['days'] }
    expect(activitiesOutsideSettings(data.activities, settings).map((s) => s.id)).toEqual(['sab', 'tarde'])
    const out = applySettings(data, settings)
    expect(out.activities.map((s) => s.id)).toEqual(['in'])
    expect(out.settings.days).toEqual([0, 1, 2, 3, 4])
  })
})

describe('parseAppData com configuração', () => {
  it('rejeita configuração inválida e atividades fora dela', () => {
    const data = createDefaultData()
    expect(() => parseAppData({ ...data, settings: { days: [], startMinutes: 480, endMinutes: 600 } })).toThrow(/pelo menos um dia/)
    expect(() => parseAppData({ ...data, settings: { days: [0], startMinutes: 600, endMinutes: 480 } })).toThrow(/período/)
    expect(() => parseAppData({ ...data, settings: { days: [0], startMinutes: 485, endMinutes: 600 } })).toThrow(/período/)
    expect(() => parseAppData({ ...data, settings: { ...DEFAULT_SETTINGS, days: [0] } })).toThrow(/não está entre os dias/)
    expect(() => parseAppData({ ...data, settings: { ...DEFAULT_SETTINGS, endMinutes: 600 } })).toThrow(/fora de/)
  })

  it('aceita domingo e período até 24:00', () => {
    const data = { ...createDefaultData(), activities: [] }
    const settings = { days: [6, 0], startMinutes: 0, endMinutes: 1440 }
    expect(parseAppData({ ...data, settings }).settings).toEqual({ days: [0, 6], startMinutes: 0, endMinutes: 1440 })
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
