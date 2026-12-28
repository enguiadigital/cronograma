import { describe, expect, it } from 'vitest'
import type { Activity, AppData } from '../types'
import { appDataFromDocuments, diffAppData } from './sync'
import type { CollectionName, DocWrite } from './sync'
import { defaultGrid } from './time'
import { parseAppData } from './validation'

const activity = (id: string, day: Activity['day'], startMinutes: number): Activity => ({
  id,
  scheduleId: 's1',
  scenarioId: 's1:v1',
  categoryId: 'c1',
  day,
  startMinutes,
  endMinutes: startMinutes + 60,
})

const base: AppData = {
  schedules: [
    {
      id: 's1',
      name: 'Ana',
      grid: defaultGrid(),
      scenarios: [{ id: 's1:v1', name: 'Cenário 1' }],
      mainScenarioId: 's1:v1',
    },
    {
      id: 's2',
      name: 'Bia',
      grid: defaultGrid(),
      scenarios: [{ id: 's2:v1', name: 'Cenário 1' }],
      mainScenarioId: 's2:v1',
    },
  ],
  categories: [{ id: 'c1', name: 'Reunião', color: '#c4b5fd' }],
  activities: [activity('a1', 0, 480), activity('a2', 1, 540), activity('a3', 2, 600)],
  appointments: [],
}

const summary = (writes: DocWrite[]) => writes.map((w) => `${w.data ? 'set' : 'delete'} ${w.collection}/${w.id}`)

describe('sincronização com o banco de documentos', () => {
  it('sem nada no banco, grava todos os itens (cronogramas e categorias com a posição)', () => {
    const writes = diffAppData(null, base)
    expect(summary(writes)).toEqual([
      'set schedules/s1',
      'set schedules/s2',
      'set categories/c1',
      'set activities/a1',
      'set activities/a2',
      'set activities/a3',
    ])
    expect(writes[1].data).toMatchObject({ name: 'Bia', order: 1 })
    expect(writes[3].data).not.toHaveProperty('order')
  })

  it('grava só o que mudou e apaga o que saiu (excluir uma atividade não regrava as outras)', () => {
    const next: AppData = {
      ...base,
      activities: [base.activities[0], { ...base.activities[2], description: 'Foco' }],
      appointments: [{ id: 'p1', date: '2026-12-28', startMinutes: 480, endMinutes: 540, title: 'Consulta' }],
    }
    expect(summary(diffAppData(base, next))).toEqual([
      'set activities/a3',
      'delete activities/a2',
      'set appointments/p1',
    ])
    expect(diffAppData(next, next)).toEqual([])
  })

  it('reordenar cronogramas grava a nova posição deles', () => {
    const next = { ...base, schedules: [base.schedules[1], base.schedules[0]] }
    expect(summary(diffAppData(base, next))).toEqual(['set schedules/s2', 'set schedules/s1'])
  })

  it('não manda campos undefined (o Firestore não os aceita)', () => {
    const next = { ...base, activities: [{ ...base.activities[0], description: undefined }] }
    const write = diffAppData(null, next).find((w) => w.id === 'a1')!
    expect(Object.keys(write.data!)).not.toContain('description')
  })

  it('remonta os dados lidos na ordem guardada e passa na validação', () => {
    const byCollection = (name: CollectionName) =>
      diffAppData(null, base)
        .filter((w) => w.collection === name)
        .map((w) => w.data!)
        .reverse() // o banco não garante a ordem
    const raw = appDataFromDocuments({
      schedules: byCollection('schedules'),
      categories: byCollection('categories'),
      activities: byCollection('activities'),
      appointments: byCollection('appointments'),
    })
    const data = parseAppData(raw)
    expect(data.schedules.map((s) => s.id)).toEqual(['s1', 's2'])
    expect(data.schedules[0]).not.toHaveProperty('order')
    expect(data.activities.map((a) => a.id)).toEqual(['a1', 'a2', 'a3'])
    expect(diffAppData(base, data)).toEqual([])
  })
})
