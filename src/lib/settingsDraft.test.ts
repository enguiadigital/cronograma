import { describe, expect, it } from 'vitest'
import { activityTypesInvalid, activityTypesToSave, addBlankActivityType, gridSettingsValid } from './settingsDraft'
import { DEFAULT_SETTINGS } from './time'

const old = { id: 'a', name: ' Aula ', color: '#fff' }
const blankNew = { id: 'n', name: '  ', color: '#000' }
const isNew = (t: { id: string }) => t.id === 'n'

describe('rascunho de configurações', () => {
  it('tipo existente sem nome invalida; tipo novo em branco não', () => {
    expect(activityTypesInvalid([old, blankNew], isNew)).toBe(false)
    expect(activityTypesInvalid([{ ...old, name: '' }], isNew)).toBe(true)
  })

  it('ao salvar, ignora tipos novos em branco e apara nomes', () => {
    expect(activityTypesToSave([old, blankNew], isNew)).toEqual([{ id: 'a', name: 'Aula', color: '#fff' }])
  })

  it('novo tipo entra em branco ao fim da lista', () => {
    const next = addBlankActivityType([old])
    expect(next).toHaveLength(2)
    expect(next[1].name).toBe('')
  })

  it('grade precisa de um dia e fim depois do início', () => {
    expect(gridSettingsValid(DEFAULT_SETTINGS)).toBe(true)
    expect(gridSettingsValid({ ...DEFAULT_SETTINGS, days: [] })).toBe(false)
    expect(gridSettingsValid({ ...DEFAULT_SETTINGS, endMinutes: DEFAULT_SETTINGS.startMinutes })).toBe(false)
  })
})
