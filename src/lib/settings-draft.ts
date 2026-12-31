import type { Category, GridSettings } from '../types'
import { createId } from './misc'
import { nextCategoryColor } from './palette'

/** Rascunhos de edição: regras para as categorias e a grade antes de salvar. */

/**
 * Lista final a salvar: nomes aparados, sem as categorias novas deixadas em branco; as que já existiam e ficaram sem
 * nome voltam ao nome salvo (`saved`).
 */
export function categoriesToSave(draft: Category[], isNew: (c: Category) => boolean, saved: Category[] = []): Category[] {
  const savedName = new Map(saved.map((c) => [c.id, c.name]))
  return draft
    .filter((c) => !(c.name.trim() === '' && isNew(c)))
    .map((c) => ({ ...c, name: c.name.trim() || (savedName.get(c.id) ?? c.name) }))
}

/**
 * Adiciona uma categoria nova (em branco ou com `name`; cor: `color` ou a próxima livre) ao rascunho. Entra sem aceitar
 * agendamentos (liga-se no switch da linha).
 */
export function addBlankCategory(list: Category[], name = '', color = nextCategoryColor(list)): Category[] {
  return [...list, { id: createId(), name, color, bookable: false }]
}

/** Grade válida: pelo menos um dia e fim depois do início. */
export const gridSettingsValid = (grid: GridSettings) => grid.days.length > 0 && grid.endMinutes > grid.startMinutes
