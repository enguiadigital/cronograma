import type { DayIndex } from '../types'
import { todayIndex } from './time'

/**
 * Datas de calendário como texto "AAAA-MM-DD" (sem hora nem fuso: o dia do calendário local). Assim elas se comparam
 * como texto (ordem alfabética = ordem das datas) e vão direto para um `<input type="date">`.
 */

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/

/** Texto no formato AAAA-MM-DD de uma data que existe (ex.: não aceita 2026-02-30). */
export function isISODate(value: unknown): value is string {
  if (typeof value !== 'string') return false
  const m = ISO_DATE.exec(value)
  if (!m) return false
  const date = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  return toISODate(date) === value
}

/** O dia (local) de uma data, como AAAA-MM-DD. */
export function toISODate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** Meia-noite (local) do dia AAAA-MM-DD. */
export function fromISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function todayISO(now = new Date()): string {
  return toISODate(now)
}

/** O dia `n` dias depois (ou antes, se negativo). */
export function addDays(iso: string, n: number): string {
  const date = fromISODate(iso)
  date.setDate(date.getDate() + n)
  return toISODate(date)
}

/** Dia da semana como índice da grade (0 = segunda … 6 = domingo). */
export function weekdayOf(iso: string): DayIndex {
  return todayIndex(fromISODate(iso))
}

const longFormat = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
const shortFormat = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' })
const shortYearFormat = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' })

/** Ex.: "quarta-feira, 24 de dezembro". */
export function formatDateLong(iso: string): string {
  return longFormat.format(fromISODate(iso))
}

/** Ex.: "24 de dez." (com o ano, se não for o deste ano: "24 de dez. de 2027"). */
export function formatDateShort(iso: string, now = new Date()): string {
  const date = fromISODate(iso)
  return (date.getFullYear() === now.getFullYear() ? shortFormat : shortYearFormat).format(date)
}
