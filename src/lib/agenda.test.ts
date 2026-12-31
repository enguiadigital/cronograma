import { describe, expect, it } from 'vitest'
import type { Activity, AppData, Appointment, DayIndex } from '../types'
import type { AgendaFilter, DateRange } from './agenda'
import {
  NO_FILTER,
  agendaDays,
  bookableUnset,
  needsBookableChoice,
  filterSlots,
  formatDateRange,
  DEFAULT_AGENDA_PREFS,
  isFiltering,
  parseAgendaPrefs,
  layoutLanes,
  monthOf,
  weekOf,
} from './agenda'
import { addDays, isISODate, weekdayOf } from './dates'
import { removeSchedule, replaceCategories } from './operations'
import { defaultGrid } from './time'
import { parseAppData } from './validation'

const activity = (
  id: string,
  scheduleId: string,
  categoryId: string,
  day: DayIndex,
  start: number,
  end: number,
): Activity => ({ id, scheduleId, scenarioId: 'v', categoryId, day, startMinutes: start, endMinutes: end })

// Bianca e Elton têm almoço e reuniões; Ana só reuniões.
const data = (): AppData => ({
  schedules: [
    {
      id: 'bianca',
      name: 'Bianca',
      grid: defaultGrid(),
      scenarios: [{ id: 'v', name: 'Cenário 1' }],
      mainScenarioId: 'v',
    },
    {
      id: 'elton',
      name: 'Elton',
      grid: defaultGrid(),
      scenarios: [{ id: 'v', name: 'Cenário 1' }],
      mainScenarioId: 'v',
    },
    { id: 'ana', name: 'Ana', grid: defaultGrid(), scenarios: [{ id: 'v', name: 'Cenário 1' }], mainScenarioId: 'v' },
  ],
  categories: [
    { id: 'almoco', name: 'Almoço', color: '#cbd5e1' },
    { id: 'reuniao', name: 'Reunião', color: '#c4b5fd' },
  ],
  activities: [
    activity('b1', 'bianca', 'almoco', 0, 720, 780),
    activity('b2', 'bianca', 'reuniao', 0, 840, 900),
    activity('b3', 'bianca', 'reuniao', 2, 600, 660),
    activity('e1', 'elton', 'reuniao', 0, 840, 900),
    activity('e2', 'elton', 'reuniao', 0, 540, 600),
    activity('e3', 'elton', 'almoco', 0, 720, 780),
    activity('a1', 'ana', 'reuniao', 0, 540, 600),
  ],
  appointments: [],
})

/** Semana de 21 (segunda) a 27 de dezembro de 2026. */
const week: DateRange = { start: '2026-12-21', end: '2026-12-27' }

/** Agendamento no horário de uma atividade dos dados de exemplo (com a cópia do horário, como o app faz). */
const book = (activityId: string, date: string, title = 'T', id = `ag-${activityId}-${date}`): Appointment => {
  const d = data()
  const a = d.activities.find((x) => x.id === activityId)!
  const s = d.schedules.find((x) => x.id === a.scheduleId)!
  const c = d.categories.find((x) => x.id === a.categoryId)!
  return {
    id,
    date,
    startMinutes: a.startMinutes,
    endMinutes: a.endMinutes,
    scheduleId: s.id,
    scheduleName: s.name,
    categoryId: c.id,
    categoryName: c.name,
    categoryColor: c.color,
    activityId,
    title,
  }
}

describe('datas', () => {
  it('valida AAAA-MM-DD só para datas que existem', () => {
    expect(isISODate('2026-12-23')).toBe(true)
    expect(isISODate('2026-02-30')).toBe(false)
    expect(isISODate('23/12/2026')).toBe(false)
  })
  it('soma dias atravessando o mês e o ano, e acha o dia da semana', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
    expect(weekdayOf('2026-12-21')).toBe(0) // segunda
    expect(weekdayOf('2026-12-27')).toBe(6) // domingo
  })
})

describe('intervalo de datas', () => {
  it('semana de segunda a domingo e mês inteiro', () => {
    expect(weekOf('2026-12-23')).toEqual(week)
    expect(weekOf('2026-12-27')).toEqual(week)
    expect(monthOf('2026-02-10')).toEqual({ start: '2026-02-01', end: '2026-02-28' })
    expect(monthOf('2026-12-23')).toEqual({ start: '2026-12-01', end: '2026-12-31' })
  })
  it('por extenso', () => {
    const now = new Date(2026, 11, 23)
    expect(formatDateRange(week, now)).toMatch(/^21 de dez\.? a 27 de dez/)
    expect(formatDateRange({ start: '2026-12-23', end: '2026-12-23' }, now)).toMatch(/^23 de dez\.?$/)
  })
})

describe('agendaDays', () => {
  it('todos os dias do intervalo, com as atividades de todos os cronogramas no dia da semana delas', () => {
    const days = agendaDays(data(), week)
    expect(days.map((d) => d.date)).toEqual(['21', '22', '23', '24', '25', '26', '27'].map((d) => `2026-12-${d}`))
    // Segunda: por início e, no mesmo horário, na ordem dos cronogramas.
    expect(days[0].slots.map((s) => s.activityId)).toEqual(['e2', 'a1', 'b1', 'e3', 'b2', 'e1'])
    expect(days[2].slots.map((s) => s.activityId)).toEqual(['b3'])
    expect(days[1].slots).toEqual([])
  })
  it('filtra por cronograma, categoria e situação (livre ou agendado)', () => {
    const slots = agendaDays({ ...data(), appointments: [book('e2', '2026-12-21')] }, week)[0].slots
    const ids = (f: Partial<AgendaFilter>) => filterSlots(slots, { ...NO_FILTER, ...f }).map((s) => s.activityId)
    expect(ids({ scheduleIds: ['elton'] })).toEqual(['e2', 'e3', 'e1'])
    expect(ids({ scheduleIds: ['bianca', 'elton'], categoryIds: ['reuniao'] })).toEqual(['e2', 'b2', 'e1'])
    expect(ids({ categoryIds: ['almoco'] })).toEqual(['b1', 'e3'])
    expect(ids({ status: 'booked' })).toEqual(['e2'])
    expect(ids({ status: 'free', scheduleIds: ['elton'], categoryIds: ['reuniao'] })).toEqual(['e1'])
    expect(isFiltering(NO_FILTER)).toBe(false)
    expect(isFiltering({ ...NO_FILTER, status: 'free' })).toBe(true)
  })
  it('junta o agendamento ao horário na data dele (na semana seguinte, o mesmo horário está livre)', () => {
    const booked = { ...data(), appointments: [book('b3', '2026-12-23', 'Alinhamento')] }
    const days = agendaDays(booked, { start: '2026-12-23', end: '2026-12-30' })
    expect(days[0].slots).toHaveLength(1)
    expect(days[0].slots[0].appointment?.title).toBe('Alinhamento')
    expect(days[7].slots[0]).toMatchObject({ date: '2026-12-30', activityId: 'b3' })
    expect(days[7].slots[0].appointment).toBeUndefined()
  })
  it('mudar o cronograma depois não muda nem apaga os agendamentos', () => {
    const appointment = book('b3', '2026-12-23', 'Alinhamento') // quarta, 10:00–11:00, Bianca, Reunião
    const wednesday = { start: '2026-12-23', end: '2026-12-23' }
    const at = (d: AppData) => agendaDays(d, wednesday)[0].slots
    // A atividade foi para 14:00–15:00: o agendamento fica às 10:00 e o novo horário aparece livre.
    const moved = {
      ...data(),
      activities: data().activities.map((a) => (a.id === 'b3' ? { ...a, startMinutes: 840, endMinutes: 900 } : a)),
      appointments: [appointment],
    }
    expect(at(moved).map((s) => [s.startMinutes, s.appointment?.title])).toEqual([
      [600, 'Alinhamento'],
      [840, undefined],
    ])
    // A atividade foi excluída: o agendamento continua.
    const deleted = {
      ...data(),
      activities: data().activities.filter((a) => a.id !== 'b3'),
      appointments: [appointment],
    }
    expect(at(deleted).map((s) => s.appointment?.title)).toEqual(['Alinhamento'])
    // A categoria e o cronograma foram excluídos: continua, com os nomes e a cor de quando foi agendado.
    const gone = removeSchedule(
      replaceCategories({ ...data(), appointments: [appointment] }, data().categories.slice(0, 1)),
      'bianca',
    )
    expect(gone.appointments).toEqual([appointment])
    expect(at(gone)[0]).toMatchObject({ scheduleName: 'Bianca', categoryName: 'Reunião', categoryColor: '#c4b5fd' })
  })
})

describe('categorias que aceitam agendamentos', () => {
  const monday = { start: '2026-12-21', end: '2026-12-21' }
  it('as que não aceitam não viram horários livres', () => {
    const d = data()
    d.categories = d.categories.map((c) => (c.id === 'almoco' ? { ...c, bookable: false } : c))
    const slots = agendaDays(d, monday)[0].slots
    expect(slots.length).toBeGreaterThan(0)
    expect(slots.every((s) => s.categoryId === 'reuniao')).toBe(true)
  })
  it('a agenda pergunta enquanto nenhuma categoria tem a escolha guardada', () => {
    const d = data()
    expect(bookableUnset(d.categories)).toBe(true)
    expect(bookableUnset([])).toBe(false)
    expect(bookableUnset([{ ...d.categories[0], bookable: true }, d.categories[1]])).toBe(false)
    // Pergunta de novo se nenhuma aceita (todas desmarcadas); uma nova (sem a escolha) aceita.
    const none = d.categories.map((c) => ({ ...c, bookable: false }))
    expect(needsBookableChoice(d.categories)).toBe(true)
    expect(needsBookableChoice(none)).toBe(true)
    expect(needsBookableChoice([...none, { id: 'nova', name: 'Nova', color: '#000' }])).toBe(false)
    expect(needsBookableChoice([{ ...d.categories[0], bookable: true }, ...none.slice(1)])).toBe(false)
    expect(needsBookableChoice([])).toBe(false)
  })
  it('a escolha é guardada nos dados', () => {
    const d = data()
    d.categories = [{ ...d.categories[0], bookable: false }, d.categories[1]]
    const parsed = parseAppData(JSON.parse(JSON.stringify(d)))
    expect(parsed.categories.map((c) => c.bookable)).toEqual([false, undefined])
  })
})

describe('agendamentos nos dados', () => {
  it('dados antigos (sem agendamentos, ou com os períodos da agenda) carregam', () => {
    const { appointments: _, ...old } = data()
    expect(parseAppData({ ...old, agendaPeriods: [{ id: 'x' }] }).appointments).toEqual([])
  })
  it('carrega os agendamentos com a cópia do horário, mesmo sem a atividade', () => {
    const kept = {
      ...book('b3', '2026-12-23', 'Ok'),
      activityId: 'sumiu',
      mode: 'presencial' as const,
      location: 'Sala 2',
    }
    expect(parseAppData({ ...data(), appointments: [kept] }).appointments).toEqual([kept])
    expect(() => parseAppData({ ...data(), appointments: [{ ...kept, date: 'x' }] })).toThrow(/data/)
  })
  it('agendamentos da versão anterior (só com a atividade) recebem a cópia dela, ou são descartados', () => {
    const raw = {
      ...data(),
      appointments: [
        { id: 'x', activityId: 'b3', date: '2026-12-23', title: 'Ok' },
        { id: 'y', activityId: 'sumiu', date: '2026-12-23', title: 'Some' },
      ],
    }
    expect(parseAppData(raw).appointments).toEqual([book('b3', '2026-12-23', 'Ok', 'x')])
  })
})

describe('agendamento avulso (fora dos horários do cronograma)', () => {
  // Quarta 23/12, 18:00–19:00, sem atividade; um sem cronograma nem categoria, outro da Bianca.
  const loose: Appointment = { id: 'av1', date: '2026-12-23', startMinutes: 1080, endMinutes: 1140, title: 'Dentista' }
  const bianca: Appointment = {
    id: 'av2',
    date: '2026-12-23',
    startMinutes: 600,
    endMinutes: 630,
    scheduleId: 'bianca',
    scheduleName: 'Bianca',
    title: 'Ligação',
  }
  it('aparece no dia, em ordem de início, e é avulso', () => {
    const day = agendaDays({ ...data(), appointments: [loose] }, week)[2]
    expect(day.slots.map((s) => s.appointment?.id ?? s.activityId)).toEqual(['b3', 'av1'])
    expect(day.slots[1]).toMatchObject({ startMinutes: 1080, appointment: loose })
    expect(day.slots[1].scheduleId).toBeUndefined()
  })
  it('com cronograma, ocupa o horário livre que ele cobre; filtrar por cronograma ou categoria esconde o sem', () => {
    const day = agendaDays({ ...data(), appointments: [loose, bianca] }, week)[2]
    // 10:00–11:00 da Bianca (b3) fica ocupado pelo das 10:00–10:30.
    expect(day.slots.map((s) => s.appointment?.id ?? s.activityId)).toEqual(['av2', 'av1'])
    expect(filterSlots(day.slots, { ...NO_FILTER, scheduleIds: ['bianca'] }).map((s) => s.appointment?.id)).toEqual([
      'av2',
    ])
    expect(filterSlots(day.slots, { ...NO_FILTER, categoryIds: ['reuniao'] })).toEqual([])
    expect(filterSlots(day.slots, { ...NO_FILTER, status: 'booked' })).toHaveLength(2)
  })
  it('carrega dos dados sem cronograma nem categoria; o de um horário precisa deles', () => {
    expect(parseAppData({ ...data(), appointments: [loose, bianca] }).appointments).toEqual([loose, bianca])
    const { scheduleId: _, ...noSchedule } = book('b3', '2026-12-23')
    expect(() => parseAppData({ ...data(), appointments: [noSchedule] })).toThrow(/profissional ou a categoria/)
  })
})

describe('opções salvas da agenda', () => {
  it('sem nada salvo ou inválido: sem filtros, em lista', () => {
    expect(parseAgendaPrefs(null)).toEqual(DEFAULT_AGENDA_PREFS)
    expect(parseAgendaPrefs('x')).toEqual(DEFAULT_AGENDA_PREFS)
    expect(parseAgendaPrefs({ filter: { scheduleIds: [1], status: 'nada' } })).toEqual(DEFAULT_AGENDA_PREFS)
  })
  it('guarda filtros, visualização e painel (o período não: a agenda abre sempre em hoje)', () => {
    const prefs = {
      filter: { scheduleIds: ['b'], categoryIds: ['reuniao'], status: 'free' },
      view: 'grid',
      filtersOpen: true,
    }
    expect(parseAgendaPrefs(JSON.parse(JSON.stringify(prefs)))).toEqual(prefs)
    expect(parseAgendaPrefs({ ...prefs, period: 'week', customRange: null })).toEqual(prefs)
    expect(parseAgendaPrefs({ view: 'grid' }).view).toBe('grid')
    expect(parseAgendaPrefs({ view: 'tabela' }).view).toBe('list')
  })
})

describe('grade da agenda', () => {
  it('põe lado a lado só os horários que se sobrepõem', () => {
    const slot = (startMinutes: number, endMinutes: number) => ({ startMinutes, endMinutes })
    expect(layoutLanes([slot(480, 540), slot(540, 600)])).toEqual([
      { lane: 0, lanes: 1 },
      { lane: 0, lanes: 1 },
    ])
    expect(layoutLanes([slot(480, 600), slot(510, 540), slot(540, 570), slot(600, 660)])).toEqual([
      { lane: 0, lanes: 2 },
      { lane: 1, lanes: 2 },
      { lane: 1, lanes: 2 },
      { lane: 0, lanes: 1 },
    ])
  })
})
