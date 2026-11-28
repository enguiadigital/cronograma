import type { DayIndex, ScheduleSettings } from '../types'

/** Início padrão da grade (08:00) em minutos desde 00:00. */
export const DAY_START = 8 * 60
/** Fim padrão da grade (21:00) em minutos desde 00:00. */
export const DAY_END = 21 * 60
/** Último horário possível para o fim do período (24:00). */
export const MIDNIGHT = 24 * 60
/** Tamanho de cada célula da grade, em minutos. */
export const STEP = 30
/** Quantidade de linhas da grade padrão (26: 08:00, 08:30, …, 20:30). */
export const ROW_COUNT = (DAY_END - DAY_START) / STEP
/** Altura mínima de uma linha de 30 minutos, em pixels (ela estica para a grade ocupar a tela). */
export const ROW_HEIGHT = 36

export const DAYS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'] as const
export const DAY_SHORT = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'] as const
/** Todos os dias da semana, de segunda a domingo. */
export const DAY_INDICES: readonly DayIndex[] = [0, 1, 2, 3, 4, 5, 6]

/** Configuração padrão: segunda a sábado, das 08:00 às 21:00. */
export const DEFAULT_SETTINGS: ScheduleSettings = {
  days: [0, 1, 2, 3, 4, 5],
  startMinutes: DAY_START,
  endMinutes: DAY_END,
}

export function isDayIndex(value: unknown): value is DayIndex {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 6
}

/** Quantidade de linhas de 30 min de um período. */
export function rowCount(settings: Pick<ScheduleSettings, 'startMinutes' | 'endMinutes'>): number {
  return (settings.endMinutes - settings.startMinutes) / STEP
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 480 → "08:00" */
export function formatMinutes(total: number): string {
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`
}

/** "08:00" → 480. Retorna NaN para entradas inválidas. */
export function parseTime(text: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(text.trim())
  if (!match) return NaN
  const h = Number(match[1])
  const m = Number(match[2])
  if (h > 23 || m > 59) return NaN
  return h * 60 + m
}

/** (480, 540) → "08:00–09:00" */
export function formatRange(start: number, end: number): string {
  return `${formatMinutes(start)}–${formatMinutes(end)}`
}

/** 90 → "1h30", 120 → "2h", 30 → "30min" */
export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m}min`
  if (m === 0) return `${h}h`
  return `${h}h${pad(m)}`
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export type SnapMode = 'round' | 'floor' | 'ceil'

/** Encaixa um valor em minutos no múltiplo de `step` mais próximo (ou abaixo/acima). */
export function snapMinutes(minutes: number, mode: SnapMode = 'round', step = STEP): number {
  const fn = mode === 'floor' ? Math.floor : mode === 'ceil' ? Math.ceil : Math.round
  // `+ 0` normaliza -0 para 0.
  return fn(minutes / step) * step + 0
}

/** Converte um deslocamento em pixels (a partir do topo da grade) em minutos, sem snap. */
export function offsetToMinutes(offsetPx: number, rowHeight = ROW_HEIGHT, start = DAY_START): number {
  return start + (offsetPx / rowHeight) * STEP
}

/** Converte uma diferença em pixels numa diferença em minutos já encaixada na grade. */
export function pixelDeltaToMinutes(deltaPx: number, rowHeight = ROW_HEIGHT): number {
  return snapMinutes((deltaPx / rowHeight) * STEP)
}

/** Início (em minutos) da célula que contém o deslocamento `offsetPx`, limitado à grade. */
export function cellAtOffset(offsetPx: number, rowHeight = ROW_HEIGHT, start = DAY_START, end = DAY_END): number {
  return clamp(snapMinutes(offsetToMinutes(offsetPx, rowHeight, start), 'floor'), start, end - STEP)
}

/** Posição vertical (px) de um horário dentro da grade. */
export function minutesToOffset(minutes: number, rowHeight = ROW_HEIGHT, start = DAY_START): number {
  return ((minutes - start) / STEP) * rowHeight
}

/** Todos os horários da grade de `from` até `to` (inclusive), de 30 em 30. */
export function timeOptions(from = DAY_START, to = DAY_END): number[] {
  const out: number[] = []
  for (let m = from; m <= to; m += STEP) out.push(m)
  return out
}

/** Horários de `from` a `to` (de 30 em 30 min) como opções do Select: valor em minutos (texto) e rótulo "HH:MM". */
export function timeSelectOptions(from: number, to: number): { value: string; label: string }[] {
  return timeOptions(from, to).map((m) => ({ value: String(m), label: formatMinutes(m) }))
}

/** Dia da semana atual como índice da grade (0 = segunda … 6 = domingo). */
export function todayIndex(date = new Date()): DayIndex {
  const js = date.getDay() // 0 = domingo
  return (js === 0 ? 6 : js - 1) as DayIndex
}
