import { describe, expect, it } from 'vitest'
import { createDefaultData, createEmptyData } from './defaults'
import { createLocalStorageRepository } from './schedule-repository'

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
  it('salva e carrega os dados', async () => {
    const storage = memoryStorage()
    const repo = createLocalStorageRepository(() => storage)
    const data = createDefaultData()
    await repo.save(data)
    const saved = JSON.parse(storage.getItem('cronograma:data')!)
    expect(saved.schedules.map((a: { name: string }) => a.name)).toEqual(['Profissional de exemplo'])
    expect(await repo.load()).toEqual(data)
  })

  it('primeiro acesso (nada salvo): sem cronogramas', async () => {
    expect(await createLocalStorageRepository(() => memoryStorage()).load()).toEqual(createEmptyData())
  })

  it('dados salvos inválidos: começa sem cronogramas', async () => {
    const storage = memoryStorage({ 'cronograma:data': JSON.stringify({ schedules: [{ id: 'x' }] }) })
    const warn = console.warn
    console.warn = () => {}
    expect(await createLocalStorageRepository(() => storage).load()).toEqual(createEmptyData())
    console.warn = warn
  })
})
