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

/** Ex.: "24/12/2026" (o formato do campo de data enquanto se digita). */
export function formatDateNumeric(iso: string): string {
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

/**
 * Data digitada → AAAA-MM-DD (ou `null` se não for uma data que existe). Aceita dia/mês/ano com "/", "-", "." ou espaço
 * ("24/12/2026", "24-12-26", "24.12"), só os números ("24122026", "2412") e "hoje", "amanhã" e "ontem". Sem o ano, vale
 * o de `base`; sem o mês, o mês de `base`; ano com 2 dígitos é 20xx.
 */
export function parseDateInput(text: string, base: string): string | null {
  const raw = text
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
  if (!raw) return null
  const today = todayISO()
  if (raw === 'hoje') return today
  if (raw === 'amanha') return addDays(today, 1)
  if (raw === 'ontem') return addDays(today, -1)
  let parts: string[]
  if (/^\d+$/.test(raw)) {
    // Só números: DD, DDMM, DDMMAA ou DDMMAAAA (1 dígito é só o dia).
    if (raw.length <= 2) parts = [raw]
    else if (raw.length === 4 || raw.length === 6 || raw.length === 8)
      parts = [raw.slice(0, 2), raw.slice(2, 4), raw.slice(4)]
    else return null
    parts = parts.filter(Boolean)
  } else {
    parts = raw.split(/\s*[/.\-\s]\s*/).filter(Boolean)
    if (parts.length > 3 || parts.some((p) => !/^\d+$/.test(p))) return null
  }
  const [by, bm] = base.split('-').map(Number)
  const day = Number(parts[0])
  const month = parts[1] !== undefined ? Number(parts[1]) : bm
  let year = parts[2] !== undefined ? Number(parts[2]) : by
  if (parts[2] !== undefined && parts[2].length <= 2) year += 2000
  else if (parts[2] !== undefined && parts[2].length !== 4) return null
  const pad = (n: number) => String(n).padStart(2, '0')
  const iso = `${year}-${pad(month)}-${pad(day)}`
  return isISODate(iso) ? iso : null
}
