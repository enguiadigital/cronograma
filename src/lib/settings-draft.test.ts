import { describe, expect, it } from 'vitest'
import { categoriesToSave, addBlankCategory, gridSettingsValid } from './settings-draft'
import { DEFAULT_GRID } from './time'

const old = { id: 'a', name: ' Atendimento ', color: '#fff' }
const blankNew = { id: 'n', name: '  ', color: '#000' }
const isNew = (c: { id: string }) => c.id === 'n'

describe('rascunho de categorias', () => {
  it('categoria existente deixada sem nome volta ao nome salvo', () => {
    expect(categoriesToSave([{ ...old, name: '  ' }], isNew, [old])).toEqual([{ ...old, name: ' Atendimento ' }])
  })

  it('ao salvar, ignora categorias novas em branco e apara nomes', () => {
    expect(categoriesToSave([old, blankNew], isNew)).toEqual([{ id: 'a', name: 'Atendimento', color: '#fff' }])
  })

  it('nova categoria entra em branco ao fim da lista, sem aceitar agendamentos', () => {
    const next = addBlankCategory([old])
    expect(next).toHaveLength(2)
    expect(next[1].name).toBe('')
    expect(next[1].bookable).toBe(false)
  })

  it('grade precisa de um dia e fim depois do início', () => {
    expect(gridSettingsValid(DEFAULT_GRID)).toBe(true)
    expect(gridSettingsValid({ ...DEFAULT_GRID, days: [] })).toBe(false)
    expect(gridSettingsValid({ ...DEFAULT_GRID, endMinutes: DEFAULT_GRID.startMinutes })).toBe(false)
  })
})
