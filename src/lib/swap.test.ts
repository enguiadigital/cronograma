import { describe, expect, it } from 'vitest'
import { swapPlacements } from './operations'

const p = (day: 0 | 1 | 2, start: number, end: number) => ({ day, startMinutes: start, endMinutes: end }) as const

describe('swapPlacements (trocar de lugar)', () => {
  it('em dias diferentes: cada uma vai para o dia e o início da outra, com a própria duração', () => {
    expect(swapPlacements(p(0, 540, 600), p(2, 840, 960))).toEqual([p(2, 840, 900), p(0, 540, 660)])
  })

  it('no mesmo dia, vizinhas com durações diferentes: trocam a ordem sem se sobrepor', () => {
    // 09:00–10:00 e 10:00–12:00 → a segunda vai para 09:00–11:00 e a primeira para 11:00–12:00
    expect(swapPlacements(p(0, 540, 600), p(0, 600, 720))).toEqual([p(0, 660, 720), p(0, 540, 660)])
    // a ordem dos argumentos não importa
    expect(swapPlacements(p(0, 600, 720), p(0, 540, 600))).toEqual([p(0, 540, 660), p(0, 660, 720)])
  })

  it('no mesmo dia, com espaço entre elas: o espaço se mantém', () => {
    // 08:00–09:00 e 11:00–11:30 → a segunda vai para 08:00–08:30 e a primeira para 10:30–11:30
    expect(swapPlacements(p(1, 480, 540), p(1, 660, 690))).toEqual([p(1, 630, 690), p(1, 480, 510)])
  })
})
