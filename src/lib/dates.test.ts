import { describe, expect, it } from 'vitest'
import { addDays, formatDateNumeric, parseDateInput, todayISO } from './dates'

describe('parseDateInput', () => {
  const base = '2026-12-26'
  it('aceita dia/mês/ano com vários separadores', () => {
    expect(parseDateInput('24/12/2026', base)).toBe('2026-12-24')
    expect(parseDateInput('5-1-27', base)).toBe('2027-01-05')
    expect(parseDateInput('3.2', base)).toBe('2026-02-03')
    expect(parseDateInput(' 7 3 2028 ', base)).toBe('2028-03-07')
  })
  it('aceita só números', () => {
    expect(parseDateInput('9', base)).toBe('2026-12-09')
    expect(parseDateInput('0101', base)).toBe('2026-01-01')
    expect(parseDateInput('010127', base)).toBe('2027-01-01')
    expect(parseDateInput('15032027', base)).toBe('2027-03-15')
  })
  it('aceita hoje, amanhã e ontem', () => {
    expect(parseDateInput('Hoje', base)).toBe(todayISO())
    expect(parseDateInput('amanhã', base)).toBe(addDays(todayISO(), 1))
    expect(parseDateInput('ontem', base)).toBe(addDays(todayISO(), -1))
  })
  it('recusa datas que não existem ou texto inválido', () => {
    expect(parseDateInput('31/02/2026', base)).toBeNull()
    expect(parseDateInput('32', base)).toBeNull()
    expect(parseDateInput('abc', base)).toBeNull()
    expect(parseDateInput('12345', base)).toBeNull()
    expect(parseDateInput('1/2/203', base)).toBeNull()
    expect(parseDateInput('', base)).toBeNull()
  })
  it('formatDateNumeric', () => {
    expect(formatDateNumeric('2026-01-05')).toBe('05/01/2026')
  })
})
