import type { ActivityType, ScheduleSettings } from '../types'
import { createId } from './misc'
import { nextActivityTypeColor } from './palette'

/** Rascunho do modal de configurações: regras para os tipos de atividade e a grade antes de salvar. */

/** Tipos novos deixados sem nome são ignorados ao salvar; os que já existiam não podem ficar sem nome. */
export function activityTypesInvalid(draft: ActivityType[], isNew: (t: ActivityType) => boolean): boolean {
  return draft.some((t) => t.name.trim() === '' && !isNew(t))
}

/** Lista final a salvar: sem os tipos novos em branco e com os nomes aparados. */
export function activityTypesToSave(draft: ActivityType[], isNew: (t: ActivityType) => boolean): ActivityType[] {
  return draft.filter((t) => !(t.name.trim() === '' && isNew(t))).map((t) => ({ ...t, name: t.name.trim() }))
}

/** Adiciona um tipo novo em branco (com a próxima cor livre) ao rascunho. */
export function addBlankActivityType(list: ActivityType[]): ActivityType[] {
  return [...list, { id: createId(), name: '', color: nextActivityTypeColor(list) }]
}

/** Grade válida: pelo menos um dia e fim depois do início. */
export const gridSettingsValid = (s: ScheduleSettings) => s.days.length > 0 && s.endMinutes > s.startMinutes
