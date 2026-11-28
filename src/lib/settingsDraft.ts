import type { Category, GridSettings } from '../types'
import { createId } from './misc'
import { nextCategoryColor } from './palette'

/** Rascunho do modal de configurações: regras para as categorias e a grade antes de salvar. */

/** Categorias novas deixadas sem nome são ignoradas ao salvar; as que já existiam não podem ficar sem nome. */
export function categoriesInvalid(draft: Category[], isNew: (c: Category) => boolean): boolean {
  return draft.some((c) => c.name.trim() === '' && !isNew(c))
}

/** Lista final a salvar: sem as categorias novas em branco e com os nomes aparados. */
export function categoriesToSave(draft: Category[], isNew: (c: Category) => boolean): Category[] {
  return draft.filter((c) => !(c.name.trim() === '' && isNew(c))).map((c) => ({ ...c, name: c.name.trim() }))
}

/** Adiciona uma categoria nova em branco (com a próxima cor livre) ao rascunho. */
export function addBlankCategory(list: Category[]): Category[] {
  return [...list, { id: createId(), name: '', color: nextCategoryColor(list) }]
}

/** Grade válida: pelo menos um dia e fim depois do início. */
export const gridSettingsValid = (grid: GridSettings) => grid.days.length > 0 && grid.endMinutes > grid.startMinutes
