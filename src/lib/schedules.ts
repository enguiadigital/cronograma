import type { AppData, RootData, Schedule } from '../types'

/** Operações puras sobre a lista de cronogramas (usadas com o histórico de desfazer). */

/**
 * Cronograma atual: o de `id`, ou o primeiro se ele não existir mais (excluído, desfeito, importado).
 * `undefined` quando não há nenhum cronograma (todos foram excluídos).
 */
export function findSchedule(root: RootData, id: string | null): Schedule | undefined {
  return root.schedules.find((s) => s.id === id) ?? root.schedules[0]
}

/** Aplica `recipe` aos dados de um cronograma. Devolve o mesmo objeto se nada mudou (não cria passo de desfazer). */
export function updateScheduleData(root: RootData, id: string, recipe: (data: AppData) => AppData): RootData {
  const current = root.schedules.find((s) => s.id === id)
  if (!current) return root
  const data = recipe(current.data)
  if (data === current.data) return root
  return { schedules: root.schedules.map((s) => (s === current ? { ...s, data } : s)) }
}

export function addSchedule(root: RootData, schedule: Schedule): RootData {
  return { schedules: [...root.schedules, schedule] }
}

export function renameSchedule(root: RootData, id: string, name: string): RootData {
  const current = root.schedules.find((s) => s.id === id)
  if (!current || current.name === name) return root
  return { schedules: root.schedules.map((s) => (s === current ? { ...s, name } : s)) }
}

/** Define a cor do cronograma (família do Tailwind: ícone, fundo e bordas; `undefined` = padrão). */
export function setScheduleColor(root: RootData, id: string, color: string | undefined): RootData {
  const current = root.schedules.find((s) => s.id === id)
  if (!current || current.color === color) return root
  const next = (s: Schedule) => {
    const { color: _old, ...rest } = s
    return color ? { ...rest, color } : rest
  }
  return { schedules: root.schedules.map((s) => (s === current ? next(s) : s)) }
}

/** Remove um cronograma (pode ser o último: o app então pede para criar um novo). */
export function removeSchedule(root: RootData, id: string): RootData {
  if (!root.schedules.some((s) => s.id === id)) return root
  return { schedules: root.schedules.filter((s) => s.id !== id) }
}

/** Primeiro nome livre: `base`, depois `base 2`, `base 3`… */
export function uniqueScheduleName(root: RootData, base: string): string {
  const names = new Set(root.schedules.map((s) => s.name))
  let name = base
  for (let n = 2; names.has(name); n++) name = `${base} ${n}`
  return name
}
