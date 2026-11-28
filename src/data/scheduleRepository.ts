import { parseAppData, parseRootData } from '../lib/validation'
import type { AppData, RootData } from '../types'

/**
 * Camada de acesso a dados. A aplicação só conhece esta interface; para trocar
 * localStorage por uma API/banco basta criar outra implementação com a mesma assinatura
 * (os métodos já são assíncronos por isso) e passá-la para `useScheduleStore`.
 */
export interface ScheduleRepository {
  load(): Promise<RootData>
  save(data: RootData): Promise<void>
}

const STORAGE_KEY = 'cronograma:data:v4'

const emptyRoot = (): RootData => ({ schedules: [] })

/**
 * Chaves de estruturas antigas (sem cronogramas). São apagadas na primeira carga:
 * a estrutura com cronogramas começa do zero, com os dados padrão.
 */
const LEGACY_KEYS = [
  'cronograma:data:v1',
  'cronograma:data:v2',
  'cronograma:selectedTeacher',
  'cronograma:selectedSchedule',
  'cronograma:infoPanelOpen',
  'cronograma:sidebarOpen',
  'cronograma:v2:selectedSchedule',
  'cronograma:v2:hoursPanelOpen',
  'cronograma:data:v3',
  'cronograma:v3:selectedWorkspace',
  'cronograma:v3:selectedSchedule',
  'cronograma:v3:hoursPanelOpen',
  'cronograma:v3:mobileScheduleOpen',
]

/** Remove do localStorage os dados da estrutura antiga. */
export function clearLegacyStorage(storage: Storage = window.localStorage) {
  try {
    for (const key of LEGACY_KEYS) storage.removeItem(key)
  } catch {
    /* ignora (modo privado etc.) */
  }
}

export function createLocalStorageRepository(
  getStorage: () => Storage = () => window.localStorage,
  key = STORAGE_KEY,
): ScheduleRepository {
  return {
    async load() {
      clearLegacyStorage(getStorage())
      const raw = getStorage().getItem(key)
      // Primeiro acesso (nada salvo): nenhum cronograma; o app abre a tela de criar um.
      if (!raw) return emptyRoot()
      try {
        return parseRootData(JSON.parse(raw))
      } catch (error) {
        console.warn('Dados salvos inválidos; começando sem cronogramas.', error)
        return emptyRoot()
      }
    },
    async save(data) {
      getStorage().setItem(key, JSON.stringify(data))
    },
  }
}

export const scheduleRepository: ScheduleRepository = createLocalStorageRepository()

/* ---------- Preferências de interface (não fazem parte dos dados) ---------- */

const SELECTED_SCHEDULE_KEY = 'cronograma:v4:selectedSchedule'

export function loadSelectedScheduleId(): string | null {
  try {
    return window.localStorage.getItem(SELECTED_SCHEDULE_KEY)
  } catch {
    return null
  }
}

export function saveSelectedScheduleId(id: string) {
  try {
    window.localStorage.setItem(SELECTED_SCHEDULE_KEY, id)
  } catch {
    /* ignora */
  }
}

const SELECTED_AGENDA_KEY = 'cronograma:v4:selectedAgenda'

export function loadSelectedAgendaId(): string | null {
  try {
    return window.localStorage.getItem(SELECTED_AGENDA_KEY)
  } catch {
    return null
  }
}

export function saveSelectedAgendaId(id: string | null) {
  try {
    if (id) window.localStorage.setItem(SELECTED_AGENDA_KEY, id)
    else window.localStorage.removeItem(SELECTED_AGENDA_KEY)
  } catch {
    /* ignora (modo privado, cota cheia etc.) */
  }
}

const HOURS_PANEL_OPEN_KEY = 'cronograma:v4:hoursPanelOpen'

/** O painel "Horas na semana" começa fechado. */
export function loadHoursPanelOpen(): boolean {
  try {
    return window.localStorage.getItem(HOURS_PANEL_OPEN_KEY) === 'true'
  } catch {
    return false
  }
}

export function saveHoursPanelOpen(open: boolean) {
  try {
    window.localStorage.setItem(HOURS_PANEL_OPEN_KEY, String(open))
  } catch {
    /* ignora */
  }
}

const MOBILE_AGENDA_OPEN_KEY = 'cronograma:v4:mobileAgendaOpen'

/** Celular: a página da agenda estava aberta (true) ou a lista de agendas (false, o padrão). */
export function loadMobileAgendaOpen(): boolean {
  try {
    return window.localStorage.getItem(MOBILE_AGENDA_OPEN_KEY) === 'true'
  } catch {
    return false
  }
}

export function saveMobileAgendaOpen(open: boolean) {
  try {
    window.localStorage.setItem(MOBILE_AGENDA_OPEN_KEY, String(open))
  } catch {
    /* ignora */
  }
}

/* ---------- Exportação / importação em JSON (de um cronograma) ---------- */

export function exportToJson(data: AppData): string {
  return JSON.stringify({ app: 'cronograma', version: 3, exportedAt: new Date().toISOString(), ...data }, null, 2)
}

/** Lança `Error` com mensagem legível se o arquivo for inválido. */
export function importFromJson(text: string): AppData {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error('O arquivo não contém JSON válido.')
  }
  return parseAppData(parsed)
}
