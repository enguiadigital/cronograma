import type { Activity, AppData, Appointment, Category, Schedule } from '../types'
import { parseAppData } from './validation'

/**
 * Cópia pública, só de leitura, de um cronograma compartilhado por link (`shares/{shareId}` no Firestore). É um pedaço
 * dos dados da conta, no mesmo formato deles, para a página do link usar a mesma grade e a mesma agenda do app: o
 * cronograma (só com o cenário principal), as atividades desse cenário, as categorias que elas e os agendamentos usam e
 * os agendamentos do cronograma. Outros cronogramas, cenários e categorias da conta não entram.
 */
export type SharedScheduleDoc = {
  /** Dono (as regras do Firestore só deixam ele gravar ou apagar). */
  ownerUid: string
  schedule: Schedule
  categories: Category[]
  activities: Activity[]
  appointments: Appointment[]
}

/** A cópia pública já lida: os dados da página do link (um cronograma só). */
export type SharedSchedule = { ownerUid: string; data: AppData }

/** Sem os campos `undefined` (o Firestore não os aceita). */
const plain = <T>(value: T): T => JSON.parse(JSON.stringify(value))

/** A cópia pública do cronograma `scheduleId` (null se ele não existir), no formato gravado no banco. */
export function buildSharedSchedule(data: AppData, scheduleId: string, ownerUid: string): SharedScheduleDoc | null {
  const found = data.schedules.find((s) => s.id === scheduleId)
  if (!found) return null
  // (sem o `shareId`: quem abre o link não precisa dele)
  const schedule: Schedule = { ...found, scenarios: found.scenarios.filter((v) => v.id === found.mainScenarioId) }
  delete schedule.shareId
  const activities = data.activities.filter((a) => a.scheduleId === scheduleId && a.scenarioId === found.mainScenarioId)
  const appointments = data.appointments.filter((a) => a.scheduleId === scheduleId)
  const used = new Set([...activities.map((a) => a.categoryId), ...appointments.map((a) => a.categoryId)])
  const categories = data.categories.filter((c) => used.has(c.id))
  return plain({ ownerUid, schedule, categories, activities, appointments })
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/**
 * Lê a cópia pública (vinda do banco, de outra pessoa) com a mesma validação dos dados da conta. Formato inválido
 * (inclusive o de versões anteriores, até o dono abrir o app e ela ser publicada de novo): null.
 */
export function parseSharedSchedule(raw: unknown): SharedSchedule | null {
  if (!isObject(raw) || !isObject(raw.schedule)) return null
  try {
    const data = parseAppData({
      schedules: [raw.schedule],
      categories: raw.categories ?? [],
      activities: raw.activities ?? [],
      appointments: raw.appointments ?? [],
    })
    return { ownerUid: typeof raw.ownerUid === 'string' ? raw.ownerUid : '', data }
  } catch {
    return null
  }
}

/** Endereço público do cronograma compartilhado (`/s/{shareId}`, dentro do caminho do app). */
export function shareUrl(shareId: string, origin = window.location.origin, base = import.meta.env.BASE_URL): string {
  return `${origin}${base.endsWith('/') ? base : `${base}/`}s/${shareId}`
}
