import type { Activity, AppData, Appointment, Category, Schedule } from '../types'

/**
 * Sincronização com um banco de documentos (Firestore): cada item das listas do `AppData` vira um documento numa
 * coleção com o nome da lista, com o `id` do item como id do documento. Cronogramas e categorias guardam também a
 * posição (`order`), porque a ordem deles é escolhida pelo usuário; atividades e agendamentos não (a ordem deles não
 * importa, e guardar a posição faria uma exclusão regravar todos os seguintes).
 */
export const COLLECTIONS = ['schedules', 'categories', 'activities', 'appointments'] as const
export type CollectionName = (typeof COLLECTIONS)[number]

const ORDERED: ReadonlySet<CollectionName> = new Set(['schedules', 'categories'])

/** Um documento a gravar (`data`) ou a apagar (`data: null`). */
export type DocWrite = { collection: CollectionName; id: string; data: Record<string, unknown> | null }

/** Sem os campos `undefined` (o Firestore não os aceita) e sem referências compartilhadas. */
const plain = (value: object): Record<string, unknown> => JSON.parse(JSON.stringify(value))

/** Os documentos de uma coleção, por id (com `order` nas coleções ordenadas). */
function documents(data: AppData, collection: CollectionName): Map<string, Record<string, unknown>> {
  const items: { id: string }[] = data[collection]
  return new Map(
    items.map((item, i) => [item.id, ORDERED.has(collection) ? { ...plain(item), order: i } : plain(item)]),
  )
}

/**
 * O que gravar para ir de `previous` (o que já está no banco; `null` = nada) para `next`: os documentos novos ou
 * mudados e as exclusões. Documentos iguais ficam de fora.
 */
export function diffAppData(previous: AppData | null, next: AppData): DocWrite[] {
  const writes: DocWrite[] = []
  for (const collection of COLLECTIONS) {
    const before = previous ? documents(previous, collection) : new Map<string, Record<string, unknown>>()
    const after = documents(next, collection)
    for (const [id, data] of after) {
      const old = before.get(id)
      if (!old || JSON.stringify(old) !== JSON.stringify(data)) writes.push({ collection, id, data })
    }
    for (const id of before.keys()) if (!after.has(id)) writes.push({ collection, id, data: null })
  }
  return writes
}

/**
 * Monta o `AppData` a partir dos documentos lidos do banco: cronogramas e categorias na ordem guardada (sem o campo
 * `order`); atividades e agendamentos numa ordem fixa (por cronograma, dia e horário; por data e horário). O resultado
 * ainda passa pela validação (`parseAppData`) de quem chama.
 */
export function appDataFromDocuments(docs: Record<CollectionName, Record<string, unknown>[]>): unknown {
  const ordered = <T>(list: Record<string, unknown>[]): T[] =>
    [...list]
      .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0))
      .map(({ order: _order, ...rest }) => rest as T)
  // (Campos lidos com String/Number: um documento mal formado não quebra a ordenação; a validação o recusa depois.)
  const str = (v: unknown) => String(v ?? '')
  const num = (v: unknown) => Number(v) || 0
  const activities = [...docs.activities].sort(
    (a, b) =>
      str(a.scheduleId).localeCompare(str(b.scheduleId)) ||
      num(a.day) - num(b.day) ||
      num(a.startMinutes) - num(b.startMinutes) ||
      str(a.id).localeCompare(str(b.id)),
  ) as Activity[]
  const appointments = [...docs.appointments].sort(
    (a, b) =>
      str(a.date).localeCompare(str(b.date)) ||
      num(a.startMinutes) - num(b.startMinutes) ||
      str(a.id).localeCompare(str(b.id)),
  ) as Appointment[]
  return {
    schedules: ordered<Schedule>(docs.schedules),
    categories: ordered<Category>(docs.categories),
    activities,
    appointments,
  }
}
