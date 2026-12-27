import { describe, expect, it } from 'vitest'
import type { Activity } from '../types'
import { placeGroup } from './operations'
import { DEFAULT_GRID } from './time'

const a = (id: string, day: Activity['day'], start: number, end: number, scheduleId = 's1'): Activity => ({
  id,
  scheduleId,
  scenarioId: 'v',
  categoryId: 'atendimento',
  day,
  startMinutes: start,
  endMinutes: end,
})
const at = (day: Activity['day'], startMinutes: number) => ({ day, startMinutes })
// Segunda: 08:00–09:30 e 10:00–11:00; outro cronograma ocupa a terça inteira
const acts = [a('x', 0, 480, 570), a('y', 0, 600, 660), a('outro', 1, 480, 1260, 's2')]
const one = (start: number, end: number, day: Activity['day'] = 0) => [{ day, startMinutes: start, endMinutes: end }]

describe('placeGroup com uma atividade', () => {
  it('cola no horário pedido se estiver livre', () => {
    expect(placeGroup(acts, 's1', 'v', one(480, 540), at(1, 540), DEFAULT_GRID)).toEqual([
      { day: 1, startMinutes: 540, endMinutes: 600 },
    ])
  })

  it('recusa conflito (o mesmo dia de outro cronograma não conta)', () => {
    expect(placeGroup(acts, 's1', 'v', one(480, 540), at(0, 540), DEFAULT_GRID)).toBeNull()
    expect(placeGroup(acts, 's2', 'v', one(480, 540), at(0, 540), DEFAULT_GRID)).not.toBeNull()
  })

  it('ajusta para caber antes do fim do período', () => {
    expect(placeGroup([], 's1', 'v', one(480, 570), at(2, 1230), DEFAULT_GRID)).toEqual([
      { day: 2, startMinutes: 1170, endMinutes: 1260 },
    ])
  })

  it('sem alvo: primeiro horário livre logo depois da original', () => {
    // 08:00–09:30 copiada: 09:30–11:00 conflita com 10:00; o primeiro livre é 11:00
    expect(placeGroup(acts, 's1', 'v', one(480, 570), null, DEFAULT_GRID)).toEqual([
      { day: 0, startMinutes: 660, endMinutes: 750 },
    ])
  })

  it('null se não houver espaço ou o dia estiver desabilitado', () => {
    expect(placeGroup(acts, 's2', 'v', one(480, 510, 1), null, DEFAULT_GRID)).toBeNull()
    expect(placeGroup([], 's1', 'v', one(480, 510), at(6, 480), DEFAULT_GRID)).toBeNull()
  })
})

describe('placeGroup com várias atividades', () => {
  // Segunda 08:00–09:00 e quarta 10:00–11:00
  const group = [
    { day: 0 as const, startMinutes: 480, endMinutes: 540 },
    { day: 2 as const, startMinutes: 600, endMinutes: 660 },
  ]

  it('mantém as distâncias de dias e horários a partir do canto superior esquerdo', () => {
    expect(placeGroup([], 's1', 'v', group, at(3, 840), DEFAULT_GRID)).toEqual([
      { day: 3, startMinutes: 840, endMinutes: 900 },
      { day: 5, startMinutes: 960, endMinutes: 1020 },
    ])
  })

  it('recusa se alguma cair num dia inexistente/desabilitado ou em conflito', () => {
    expect(placeGroup([], 's1', 'v', group, at(4, 480), DEFAULT_GRID)).toBeNull() // quarta + 4 = domingo (desabilitado)
    expect(placeGroup([a('z', 5, 960, 990)], 's1', 'v', group, at(3, 840), DEFAULT_GRID)).toBeNull()
  })

  it('sem alvo: desloca o grupo inteiro para depois dele mesmo', () => {
    expect(placeGroup([], 's1', 'v', group, null, DEFAULT_GRID)).toEqual([
      { day: 0, startMinutes: 660, endMinutes: 720 },
      { day: 2, startMinutes: 780, endMinutes: 840 },
    ])
  })
})
