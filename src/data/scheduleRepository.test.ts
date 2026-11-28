import { describe, expect, it } from 'vitest'
import { createDefaultData } from './defaults'
import { createLocalStorageRepository } from './scheduleRepository'

/** Storage em memória para os testes (o Vitest roda em Node, sem localStorage). */
function memoryStorage(initial: Record<string, string> = {}): Storage {
  const map = new Map(Object.entries(initial))
  return {
    get length() {
      return map.size
    },
    clear: () => map.clear(),
    getItem: (k) => map.get(k) ?? null,
    key: (i) => [...map.keys()][i] ?? null,
    removeItem: (k) => void map.delete(k),
    setItem: (k, v) => void map.set(k, String(v)),
  }
}

describe('scheduleRepository (localStorage)', () => {
  it('salva e carrega os cronogramas', async () => {
    const storage = memoryStorage()
    const repo = createLocalStorageRepository(() => storage)
    const root = {
      schedules: [
        { id: 'a', name: 'Meu cronograma', data: createDefaultData() },
        { id: 'b', name: 'Escola B', data: createDefaultData() },
      ],
    }
    await repo.save(root)
    const saved = JSON.parse(storage.getItem('cronograma:data')!)
    expect(saved.schedules.map((s: { name: string }) => s.name)).toEqual(['Meu cronograma', 'Escola B'])
    expect(await repo.load()).toEqual(root)
  })

  it('lista vazia (todos os cronogramas excluídos) continua vazia ao recarregar', async () => {
    const storage = memoryStorage({ 'cronograma:data': JSON.stringify({ schedules: [] }) })
    expect(await createLocalStorageRepository(() => storage).load()).toEqual({ schedules: [] })
  })

  it('dados salvos inválidos: começa sem cronogramas', async () => {
    const storage = memoryStorage({ 'cronograma:data': JSON.stringify({ schedules: [{ id: 'x' }] }) })
    const warn = console.warn
    console.warn = () => {}
    expect(await createLocalStorageRepository(() => storage).load()).toEqual({ schedules: [] })
    console.warn = warn
  })
})
