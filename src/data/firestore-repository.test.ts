import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AppData } from '../types'
import { defaultGrid } from '../lib/time'
import type { ScheduleRepository } from './schedule-repository'

/** Firestore em memória: caminho do documento → dados. */
const db = new Map<string, Record<string, unknown>>()

vi.mock('./firebase', () => ({ firebaseEnabled: true, firebaseServices: async () => ({ db: {}, auth: {} }) }))
vi.mock('firebase/firestore', () => {
  const path = (_db: unknown, ...parts: string[]) => parts.join('/')
  return {
    doc: path,
    collection: path,
    serverTimestamp: () => 'agora',
    getDoc: async (p: string) => ({ exists: () => db.has(p), data: () => db.get(p) }),
    setDoc: async (p: string, data: Record<string, unknown>) => void db.set(p, data),
    getDocs: async (p: string) => ({
      docs: [...db.entries()]
        .filter(([key]) => key.startsWith(`${p}/`) && !key.slice(p.length + 1).includes('/'))
        .map(([, data]) => ({ data: () => data })),
    }),
    writeBatch: () => {
      const ops: (() => void)[] = []
      return {
        set: (p: string, data: Record<string, unknown>) => ops.push(() => db.set(p, data)),
        delete: (p: string) => ops.push(() => db.delete(p)),
        commit: async () => ops.forEach((op) => op()),
      }
    },
  }
})

const { createFirestoreRepository, flushPendingSaves } = await import('./firestore-repository')

const sample: AppData = {
  schedules: [
    {
      id: 's1',
      name: 'Ana',
      grid: defaultGrid(),
      scenarios: [{ id: 's1:v1', name: 'Cenário 1' }],
      mainScenarioId: 's1:v1',
    },
  ],
  categories: [{ id: 'c1', name: 'Reunião', color: '#c4b5fd' }],
  activities: [
    { id: 'a1', scheduleId: 's1', scenarioId: 's1:v1', categoryId: 'c1', day: 0, startMinutes: 480, endMinutes: 540 },
  ],
  appointments: [],
}

const localWith = (data: AppData): ScheduleRepository => ({ load: async () => data, save: async () => {} })

describe('repositório no Firestore', () => {
  beforeEach(() => {
    db.clear()
    vi.useFakeTimers()
  })
  afterEach(() => vi.useRealTimers())

  it('no primeiro login, sobe os dados do navegador para a conta e avisa (uma vez só)', async () => {
    const onMigrated = vi.fn()
    const repo = createFirestoreRepository('u1', { migrateFrom: localWith(sample), onMigrated })
    const [a, b] = await Promise.all([repo.load(), repo.load()])
    expect(a).toEqual(sample)
    expect(b).toBe(a)
    expect(onMigrated).toHaveBeenCalledTimes(1)
    expect(db.has('users/u1')).toBe(true)
    expect(db.get('users/u1/schedules/s1')).toMatchObject({ name: 'Ana', order: 0 })
    expect(db.has('users/u1/activities/a1')).toBe(true)
  })

  it('com a conta já criada, lê dela (sem migrar) e grava só o que mudou, depois do atraso', async () => {
    await createFirestoreRepository('u1', { migrateFrom: localWith(sample) }).load()
    const onMigrated = vi.fn()
    const repo = createFirestoreRepository('u1', { migrateFrom: localWith({ ...sample, schedules: [] }), onMigrated })
    const data = await repo.load()
    expect(data).toEqual(sample)
    expect(onMigrated).not.toHaveBeenCalled()

    const next: AppData = { ...data, activities: [], schedules: [{ ...data.schedules[0], name: 'Ana Paula' }] }
    await repo.save(next)
    expect(db.get('users/u1/schedules/s1')).toMatchObject({ name: 'Ana' }) // ainda esperando o atraso
    await vi.runAllTimersAsync()
    await flushPendingSaves()
    expect(db.get('users/u1/schedules/s1')).toMatchObject({ name: 'Ana Paula' })
    expect(db.has('users/u1/activities/a1')).toBe(false)
  })

  it('cada conta tem os próprios dados', async () => {
    await createFirestoreRepository('u1', { migrateFrom: localWith(sample) }).load()
    const other = await createFirestoreRepository('u2').load()
    expect(other.schedules).toEqual([])
    expect(db.has('users/u2')).toBe(true)
  })
})
