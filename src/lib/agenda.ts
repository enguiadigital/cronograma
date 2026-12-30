import type { Activity, AppData, Appointment, Category, Schedule } from '../types'
import { addDays, formatDateShort, fromISODate, isISODate, weekdayOf } from './dates'

/**
 * A agenda é uma visualização: num intervalo de datas (por padrão, a semana de hoje), os horários das atividades dos
 * cronogramas — livres ou agendados —, dia a dia, com filtros de cronograma, categoria e situação.
 */

/** Um horário da semana: uma atividade, com o cronograma e a categoria dela. */
type WeeklySlot = { activity: Activity; schedule: Schedule; category: Category }

/**
 * Um horário numa data, como aparece na agenda: livre (vem de uma atividade atual) ou agendado (vem do agendamento, com
 * a cópia do horário de quando foi feito — mudar a atividade depois não o afeta).
 */
export type DatedSlot = {
  date: string
  startMinutes: number
  endMinutes: number
  /** Cronograma e categoria: sempre nos livres; no agendamento avulso, só se tiverem sido escolhidos. */
  scheduleId?: string
  scheduleName?: string
  categoryId?: string
  categoryName?: string
  categoryColor?: string
  /** Atividade de onde vem o horário (livre) ou de onde veio (agendado, se ainda for a mesma). */
  activityId?: string
  /** Descrição da atividade (só nos horários livres). */
  activityDescription?: string
  appointment?: Appointment
}

/** Um dia da agenda (AAAA-MM-DD) com os horários dele, em ordem de início. */
export type AgendaDay = { date: string; slots: DatedSlot[] }

/** Intervalo de datas da agenda (AAAA-MM-DD, os dois incluídos). */
export type DateRange = { start: string; end: string }

/** Filtros da agenda. Listas vazias = todos; `status`: todos, só os livres ou só os agendados. */
export type AgendaFilter = { scheduleIds: string[]; categoryIds: string[]; status: 'all' | 'free' | 'booked' }

export const NO_FILTER: AgendaFilter = { scheduleIds: [], categoryIds: [], status: 'all' }

/** Período da agenda: hoje, a semana de hoje ou datas escolhidas. */
export type AgendaPeriod = 'today' | 'week' | 'custom'

/** Visualização da agenda: em lista (dia a dia) ou em grade (um dia, os horários à esquerda e os cronogramas em cima). */
export type AgendaView = 'list' | 'grid'

/** O que fica salvo da agenda: o período (e as datas escolhidas), os filtros, a visualização e o painel de filtros. */
export type AgendaPrefs = {
  period: AgendaPeriod
  customRange: DateRange | null
  filter: AgendaFilter
  view: AgendaView
  /** Painel dos filtros aberto (telas grandes). */
  filtersOpen: boolean
}

export const DEFAULT_AGENDA_PREFS: AgendaPrefs = {
  period: 'week',
  customRange: null,
  filter: NO_FILTER,
  view: 'list',
  filtersOpen: false,
}

const isIdList = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string')

/** Lê as opções salvas da agenda; o que estiver inválido volta ao padrão (semana de hoje, sem filtros). */
export function parseAgendaPrefs(value: unknown): AgendaPrefs {
  if (!value || typeof value !== 'object') return DEFAULT_AGENDA_PREFS
  const v = value as Record<string, unknown>
  const r = v.customRange as Record<string, unknown> | null | undefined
  const customRange =
    r && isISODate(r.start) && isISODate(r.end) && r.start <= r.end ? { start: r.start, end: r.end } : null
  const period: AgendaPeriod =
    v.period === 'today' || v.period === 'week' ? v.period : v.period === 'custom' && customRange ? 'custom' : 'week'
  const f = (v.filter ?? {}) as Record<string, unknown>
  const filter: AgendaFilter = {
    scheduleIds: isIdList(f.scheduleIds) ? f.scheduleIds : [],
    categoryIds: isIdList(f.categoryIds) ? f.categoryIds : [],
    status: f.status === 'free' || f.status === 'booked' ? f.status : 'all',
  }
  return { period, customRange, filter, view: v.view === 'grid' ? 'grid' : 'list', filtersOpen: v.filtersOpen === true }
}

/**
 * Lado a lado, na grade da agenda, os horários de uma coluna que se sobrepõem: para cada um (na ordem recebida), a
 * faixa (`lane`, a partir de 0) e quantas faixas tem o grupo de sobrepostos dele (`lanes`). Sem sobreposição: 0 de 1.
 */
export function layoutLanes(
  slots: Pick<DatedSlot, 'startMinutes' | 'endMinutes'>[],
): { lane: number; lanes: number }[] {
  const order = slots.map((_, i) => i).sort((a, b) => slots[a].startMinutes - slots[b].startMinutes)
  const result: { lane: number; lanes: number }[] = slots.map(() => ({ lane: 0, lanes: 1 }))
  let group: number[] = []
  let laneEnds: number[] = []
  let groupEnd = -1
  const close = () => group.forEach((i) => (result[i].lanes = laneEnds.length))
  for (const i of order) {
    const { startMinutes, endMinutes } = slots[i]
    if (startMinutes >= groupEnd) {
      close()
      group = []
      laneEnds = []
    }
    let lane = laneEnds.findIndex((end) => end <= startMinutes)
    if (lane === -1) lane = laneEnds.push(endMinutes) - 1
    else laneEnds[lane] = endMinutes
    result[i].lane = lane
    group.push(i)
    groupEnd = Math.max(groupEnd, endMinutes)
  }
  close()
  return result
}

export const isFiltering = (f: AgendaFilter) =>
  f.scheduleIds.length > 0 || f.categoryIds.length > 0 || f.status !== 'all'

/** Chave estável de um horário na lista (o agendamento, ou a atividade na data). */
export const slotKey = (s: DatedSlot) => s.appointment?.id ?? `${s.activityId}|${s.date}`

/** Semana (segunda a domingo) do dia. */
export function weekOf(date: string): DateRange {
  const start = addDays(date, -weekdayOf(date))
  return { start, end: addDays(start, 6) }
}

/** Mês (do dia 1 ao último) do dia. */
export function monthOf(date: string): DateRange {
  const d = fromISODate(date)
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  return { start: `${date.slice(0, 8)}01`, end: `${date.slice(0, 8)}${String(last).padStart(2, '0')}` }
}

/** Os dois intervalos são o mesmo? */
export const sameRange = (a: DateRange, b: DateRange) => a.start === b.start && a.end === b.end

/** O intervalo por extenso: "21 de dez. a 27 de dez." ou "23 de dez." (um dia só). */
export function formatDateRange({ start, end }: DateRange, now = new Date()): string {
  if (start === end) return formatDateShort(start, now)
  return `${formatDateShort(start, now)} a ${formatDateShort(end, now)}`
}

/**
 * Horários da semana: as atividades do cenário principal de cada cronograma (só das categorias que aceitam
 * agendamentos), por dia, início e ordem dos cronogramas.
 */
function weeklySlots(data: Pick<AppData, 'schedules' | 'categories' | 'activities'>): WeeklySlot[] {
  const schedules = new Map(data.schedules.map((s) => [s.id, s]))
  const categories = new Map(data.categories.map((c) => [c.id, c]))
  const order = new Map(data.schedules.map((s, i) => [s.id, i]))
  const slots: WeeklySlot[] = []
  for (const activity of data.activities) {
    const schedule = schedules.get(activity.scheduleId)
    if (schedule?.mainScenarioId !== activity.scenarioId) continue
    const category = categories.get(activity.categoryId)
    // Categorias que não aceitam agendamentos não viram horários livres.
    if (schedule && category && category.bookable !== false) slots.push({ activity, schedule, category })
  }
  return slots.sort(
    (a, b) =>
      a.activity.day - b.activity.day ||
      a.activity.startMinutes - b.activity.startMinutes ||
      (order.get(a.schedule.id) ?? 0) - (order.get(b.schedule.id) ?? 0),
  )
}

/** Horário livre de uma atividade numa data. */
function freeSlot({ activity, schedule, category }: WeeklySlot, date: string): DatedSlot {
  return {
    date,
    startMinutes: activity.startMinutes,
    endMinutes: activity.endMinutes,
    scheduleId: schedule.id,
    scheduleName: schedule.name,
    categoryId: category.id,
    categoryName: category.name,
    categoryColor: category.color,
    activityId: activity.id,
    ...(activity.description ? { activityDescription: activity.description } : {}),
  }
}

/**
 * Horário de um agendamento: a cópia guardada nele. Nome e cor do cronograma e da categoria são os atuais, se eles
 * ainda existem (ex.: renomeados); senão, os de quando foi agendado.
 */
function bookedSlot(a: Appointment, data: Pick<AppData, 'schedules' | 'categories'>): DatedSlot {
  const schedule = a.scheduleId ? data.schedules.find((s) => s.id === a.scheduleId) : undefined
  const category = a.categoryId ? data.categories.find((c) => c.id === a.categoryId) : undefined
  return {
    date: a.date,
    startMinutes: a.startMinutes,
    endMinutes: a.endMinutes,
    ...(a.scheduleId ? { scheduleId: a.scheduleId, scheduleName: schedule?.name ?? a.scheduleName } : {}),
    ...(a.categoryId
      ? {
          categoryId: a.categoryId,
          categoryName: category?.name ?? a.categoryName,
          categoryColor: category?.color ?? a.categoryColor,
        }
      : {}),
    ...(a.activityId ? { activityId: a.activityId } : {}),
    appointment: a,
  }
}

/** Cópia do horário que vai dentro de um agendamento novo. */
export function slotSnapshot(s: DatedSlot): Omit<Appointment, 'id' | 'title' | 'description' | 'mode' | 'location'> {
  return {
    date: s.date,
    startMinutes: s.startMinutes,
    endMinutes: s.endMinutes,
    ...(s.scheduleId ? { scheduleId: s.scheduleId, scheduleName: s.scheduleName } : {}),
    ...(s.categoryId ? { categoryId: s.categoryId, categoryName: s.categoryName, categoryColor: s.categoryColor } : {}),
    ...(s.activityId ? { activityId: s.activityId } : {}),
  }
}

/**
 * Os dias do intervalo (inclui os dias sem horários; quem mostra decide se os pula). Em cada dia: os agendamentos
 * daquela data (com o horário guardado neles, mesmo que a atividade tenha mudado ou deixado de existir) e, livres, os
 * horários das atividades atuais que não batem com um agendamento do mesmo cronograma. Em ordem de início e, no mesmo
 * horário, na ordem dos cronogramas.
 */
export function agendaDays(
  data: Pick<AppData, 'schedules' | 'categories' | 'activities' | 'appointments'>,
  range: DateRange,
): AgendaDay[] {
  const weekly = weeklySlots(data)
  const order = new Map(data.schedules.map((s, i) => [s.id, i]))
  const byDate = new Map<string, Appointment[]>()
  for (const a of data.appointments) byDate.set(a.date, [...(byDate.get(a.date) ?? []), a])
  const days: AgendaDay[] = []
  for (let date = range.start; date <= range.end; date = addDays(date, 1)) {
    const day = date
    const weekday = weekdayOf(day)
    const booked = byDate.get(day) ?? []
    const free = weekly.filter(
      ({ activity, schedule }) =>
        activity.day === weekday &&
        !booked.some(
          (a) =>
            a.scheduleId === schedule.id &&
            a.startMinutes < activity.endMinutes &&
            activity.startMinutes < a.endMinutes,
        ),
    )
    const slots = [...free.map((s) => freeSlot(s, day)), ...booked.map((a) => bookedSlot(a, data))].sort(
      (a, b) =>
        a.startMinutes - b.startMinutes ||
        (order.get(a.scheduleId ?? '') ?? Infinity) - (order.get(b.scheduleId ?? '') ?? Infinity),
    )
    days.push({ date: day, slots })
  }
  return days
}

/** Só os horários que passam nos filtros. */
export function filterSlots(slots: DatedSlot[], f: AgendaFilter): DatedSlot[] {
  return slots.filter(
    (s) =>
      (f.scheduleIds.length === 0 || (!!s.scheduleId && f.scheduleIds.includes(s.scheduleId))) &&
      (f.categoryIds.length === 0 || (!!s.categoryId && f.categoryIds.includes(s.categoryId))) &&
      (f.status === 'all' || (f.status === 'booked') === !!s.appointment),
  )
}

/** Aceita agendamentos (sem o campo, aceita). */
export const isBookable = (category: Category) => category.bookable !== false

/** A agenda ainda não perguntou quais categorias aceitam agendamentos: nenhuma tem a escolha guardada. */
export const bookableUnset = (categories: Category[]) =>
  categories.length > 0 && categories.every((c) => c.bookable === undefined)
