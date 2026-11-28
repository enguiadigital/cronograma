import { parseRootData } from '../lib/validation'
import type { RootData } from '../types'

/**
 * Camada de acesso a dados. A aplicação só conhece esta interface; para trocar
 * localStorage por uma API/banco basta criar outra implementação com a mesma assinatura
 * (os métodos já são assíncronos por isso) e passá-la para `useScheduleStore`.
 */
export interface ScheduleRepository {
  load(): Promise<RootData>
  save(data: RootData): Promise<void>
}

const STORAGE_KEY = 'cronograma:data'

const emptyRoot = (): RootData => ({ schedules: [] })

export function createLocalStorageRepository(
  getStorage: () => Storage = () => window.localStorage,
  key = STORAGE_KEY,
): ScheduleRepository {
  return {
    async load() {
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

const SELECTED_SCHEDULE_KEY = 'cronograma:selectedSchedule'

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

const SELECTED_AGENDA_KEY = 'cronograma:selectedAgenda'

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

const HOURS_PANEL_OPEN_KEY = 'cronograma:hoursPanelOpen'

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

const MOBILE_AGENDA_OPEN_KEY = 'cronograma:mobileAgendaOpen'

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
