import { describe, expect, it } from 'vitest'
import { createDefaultData } from '../data/defaults'
import { parseAppData, parseRootData } from './validation'
import { contrastText } from './color'

describe('parseAppData', () => {
  it('aceita os dados padrão (ida e volta em JSON)', () => {
    const data = createDefaultData()
    expect(parseAppData(JSON.parse(JSON.stringify(data)))).toEqual(data)
  })

  it('rejeita atividades sobrepostas', () => {
    const data = createDefaultData()
    data.activities.push({ ...data.activities[0], id: 'dup', startMinutes: data.activities[0].startMinutes + 30 })
    expect(() => parseAppData(data)).toThrow(/sobreposição/)
  })

  it('rejeita referências inexistentes e horários inválidos', () => {
    const data = createDefaultData()
    expect(() => parseAppData({ ...data, activities: [{ ...data.activities[0], categoryId: 'x' }] })).toThrow(/categoria inexistente/)
    expect(() => parseAppData({ ...data, activities: [{ ...data.activities[0], endMinutes: 1290 }] })).toThrow(/fora/)
    expect(() => parseAppData({ ...data, activities: [{ ...data.activities[0], day: 7 }] })).toThrow(/dia inválido/)
  })

  it('aceita a cor do cronograma (família do Tailwind) e ignora valores inválidos', () => {
    const data = createDefaultData()
    const sch = (extra: object) => parseRootData({ schedules: [{ id: 's', name: 'Escola', data, ...extra }] }).schedules[0]
    expect(sch({ color: 'blue' })).toMatchObject({ color: 'blue' })
    expect(sch({ color: '#EFF6FF' })).not.toHaveProperty('color')
    expect(sch({ color: 'azul' })).not.toHaveProperty('color')
  })

  it('rejeita estrutura inválida', () => {
    expect(() => parseAppData(null)).toThrow()
    expect(() => parseAppData({ agendas: [] })).toThrow(/categories/)
  })
})

describe('contrastText', () => {
  it('escolhe preto em fundos claros e branco em fundos escuros', () => {
    expect(contrastText('#facc15')).toBe('#000000') // amarelo
    expect(contrastText('#9ca3af')).toBe('#000000') // cinza
    expect(contrastText('#1e3a8a')).toBe('#ffffff') // azul escuro
    expect(contrastText('#7c3aed')).toBe('#ffffff') // roxo
  })
})
