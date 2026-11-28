import { describe, expect, it } from 'vitest'
import { createDefaultData } from './defaults'
import { createLocalStorageRepository, exportToJson, importFromJson } from './scheduleRepository'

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
  it('apaga as chaves das estruturas antigas e começa sem cronogramas', async () => {
    const storage = memoryStorage({
      'cronograma:data:v1': JSON.stringify({ teachers: [{ id: 'x', name: 'Antigo' }], slotTypes: [], slots: [] }),
      'cronograma:data:v2': JSON.stringify(createDefaultData()),
      'cronograma:selectedTeacher': 'x',
      'cronograma:v2:selectedSchedule': 'exemplo',
      'outra:chave': 'mantida',
    })
    const root = await createLocalStorageRepository(() => storage).load()
    expect(root).toEqual({ schedules: [] })
    expect(storage.getItem('cronograma:data:v1')).toBeNull()
    expect(storage.getItem('cronograma:data:v2')).toBeNull()
    expect(storage.getItem('cronograma:selectedTeacher')).toBeNull()
    expect(storage.getItem('cronograma:v2:selectedSchedule')).toBeNull()
    expect(storage.getItem('outra:chave')).toBe('mantida')
  })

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
    const saved = JSON.parse(storage.getItem('cronograma:data:v4')!)
    expect(saved.schedules.map((w: { name: string }) => w.name)).toEqual(['Meu cronograma', 'Escola B'])
    expect(await repo.load()).toEqual(root)
  })

  it('lista vazia (todos os cronogramas excluídos) continua vazia ao recarregar', async () => {
    const storage = memoryStorage({ 'cronograma:data:v4': JSON.stringify({ schedules: [] }) })
    expect(await createLocalStorageRepository(() => storage).load()).toEqual({ schedules: [] })
  })

  it('dados salvos inválidos: começa sem cronogramas', async () => {
    const storage = memoryStorage({ 'cronograma:data:v4': JSON.stringify({ schedules: [{ id: 'x' }] }) })
    const warn = console.warn
    console.warn = () => {}
    expect(await createLocalStorageRepository(() => storage).load()).toEqual({ schedules: [] })
    console.warn = warn
  })

  it('exporta e importa JSON de um cronograma (ida e volta)', () => {
    const data = createDefaultData()
    expect(importFromJson(exportToJson(data))).toEqual(data)
  })

  it('rejeita JSON da estrutura antiga com mensagem clara', () => {
    expect(() => importFromJson(JSON.stringify({ teachers: [], slotTypes: [], slots: [] }))).toThrow(/agendas/)
  })
})
