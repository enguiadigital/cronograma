import { describe, expect, it } from 'vitest'
import {
  parseTimeInput,
  timeMatches,
  timeSuggestions,
  DAY_END,
  DAY_START,
  ROW_HEIGHT,
  cellAtOffset,
  formatDuration,
  formatMinutes,
  formatRange,
  pixelDeltaToMinutes,
  snapMinutes,
} from './time'

describe('constantes da grade', () => {
  it('vai das 08:00 às 21:00', () => {
    expect(DAY_START).toBe(480)
    expect(DAY_END).toBe(1260)
  })
})

describe('snapMinutes (snap de 30 minutos)', () => {
  it('arredonda para o múltiplo de 30 mais próximo', () => {
    expect(snapMinutes(480)).toBe(480)
    expect(snapMinutes(494)).toBe(480)
    expect(snapMinutes(495)).toBe(510) // empate: arredonda para cima
    expect(snapMinutes(509)).toBe(510)
    expect(snapMinutes(-14)).toBe(0)
    expect(snapMinutes(-16)).toBe(-30)
  })

  it('floor e ceil', () => {
    expect(snapMinutes(509, 'floor')).toBe(480)
    expect(snapMinutes(481, 'ceil')).toBe(510)
    expect(snapMinutes(510, 'floor')).toBe(510)
    expect(snapMinutes(510, 'ceil')).toBe(510)
  })

  it('aceita outro passo', () => {
    expect(snapMinutes(487, 'round', 15)).toBe(480)
    expect(snapMinutes(488, 'round', 15)).toBe(495)
  })

  it('nunca devolve -0', () => {
    expect(Object.is(snapMinutes(-1), 0)).toBe(true)
  })
})

describe('pixelDeltaToMinutes', () => {
  it('converte arraste em pixels para minutos encaixados', () => {
    expect(pixelDeltaToMinutes(0)).toBe(0)
    expect(pixelDeltaToMinutes(ROW_HEIGHT)).toBe(30)
    expect(pixelDeltaToMinutes(ROW_HEIGHT * 0.4)).toBe(0)
    expect(pixelDeltaToMinutes(ROW_HEIGHT * 0.6)).toBe(30)
    expect(pixelDeltaToMinutes(-ROW_HEIGHT * 2.3)).toBe(-60)
  })
})

describe('cellAtOffset', () => {
  it('devolve o início da célula sob o ponteiro', () => {
    expect(cellAtOffset(0)).toBe(480)
    expect(cellAtOffset(ROW_HEIGHT - 1)).toBe(480)
    expect(cellAtOffset(ROW_HEIGHT)).toBe(510)
    expect(cellAtOffset(ROW_HEIGHT * 2.5)).toBe(540)
  })

  it('fica limitado à grade (08:00 a 20:30)', () => {
    expect(cellAtOffset(-50)).toBe(480)
    expect(cellAtOffset(ROW_HEIGHT * 100)).toBe(1230)
  })
})

describe('formatação', () => {
  it('formatMinutes e formatRange', () => {
    expect(formatMinutes(480)).toBe('08:00')
    expect(formatMinutes(1230)).toBe('20:30')
    expect(formatRange(480, 540)).toBe('08:00–09:00')
  })

  it('formatDuration', () => {
    expect(formatDuration(30)).toBe('30min')
    expect(formatDuration(60)).toBe('1h')
    expect(formatDuration(90)).toBe('1h30')
    expect(formatDuration(720)).toBe('12h')
  })
})

describe('campos de hora livres', () => {
  it('sugestões de 15 em 15 minutos', () => {
    expect(timeSuggestions(540, 600)).toEqual([540, 555, 570, 585, 600])
    expect(timeSuggestions(547, 580)).toEqual([555, 570])
  })
  it('lê o horário digitado em vários formatos', () => {
    expect(parseTimeInput('9')).toBe(540)
    expect(parseTimeInput('09')).toBe(540)
    expect(parseTimeInput('930')).toBe(570)
    expect(parseTimeInput('0930')).toBe(570)
    expect(parseTimeInput('9:30')).toBe(570)
    expect(parseTimeInput('9h30')).toBe(570)
    expect(parseTimeInput('9h')).toBe(540)
    expect(parseTimeInput(' 10:07 ')).toBe(607)
    expect(parseTimeInput('24:00')).toBe(1440)
  })
  it('horário inválido → null', () => {
    for (const s of ['', 'abc', '25', '9:75', '24:30', '12345']) expect(parseTimeInput(s)).toBeNull()
  })
  it('filtra as sugestões pelos números digitados', () => {
    expect(timeMatches('', 540)).toBe(true)
    expect(timeMatches('9', 555)).toBe(true)
    expect(timeMatches('93', 570)).toBe(true)
    expect(timeMatches('9:3', 570)).toBe(true)
    expect(timeMatches('93', 540)).toBe(false)
    expect(timeMatches('14', 840)).toBe(true)
    expect(timeMatches('14', 540)).toBe(false)
  })
})
