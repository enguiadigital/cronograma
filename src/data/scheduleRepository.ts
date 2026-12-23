import { parseAgendaPrefs } from '../lib/agenda'
import type { AgendaPrefs } from '../lib/agenda'
import { isThemeColor } from '../lib/palette'
import { parseAppData } from '../lib/validation'
import type { AppData } from '../types'
import { createEmptyData } from './defaults'

/**
 * Camada de acesso a dados. A aplicação só conhece esta interface; para trocar
 * localStorage por uma API/banco basta criar outra implementação com a mesma assinatura
 * (os métodos já são assíncronos por isso) e passá-la para `useScheduleStore`.
 */
export interface ScheduleRepository {
  load(): Promise<AppData>
  save(data: AppData): Promise<void>
}

const STORAGE_KEY = 'cronograma:data'

export function createLocalStorageRepository(
  getStorage: () => Storage = () => window.localStorage,
  key = STORAGE_KEY,
): ScheduleRepository {
  return {
    async load() {
      const raw = getStorage().getItem(key)
      // Primeiro acesso (nada salvo): nenhum cronograma nem categoria.
      if (!raw) return createEmptyData()
      try {
        return parseAppData(JSON.parse(raw))
      } catch (error) {
        console.warn('Dados salvos inválidos; começando do zero.', error)
        return createEmptyData()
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

export function saveSelectedScheduleId(id: string | null) {
  try {
    if (id) window.localStorage.setItem(SELECTED_SCHEDULE_KEY, id)
    else window.localStorage.removeItem(SELECTED_SCHEDULE_KEY)
  } catch {
    /* ignora (modo privado, cota cheia etc.) */
  }
}

const SUMMARY_OPEN_KEY = 'cronograma:summaryOpen'

/** O painel "Resumo" começa fechado. */
export function loadSummaryOpen(): boolean {
  try {
    return window.localStorage.getItem(SUMMARY_OPEN_KEY) === 'true'
  } catch {
    return false
  }
}

export function saveSummaryOpen(open: boolean) {
  try {
    window.localStorage.setItem(SUMMARY_OPEN_KEY, String(open))
  } catch {
    /* ignora */
  }
}

const VIEW_KEY = 'cronograma:view'

/** Tela principal: a grade do cronograma aberto ou a agenda (fica salva). */
export type AppView = 'grid' | 'agenda'

export function loadView(): AppView {
  try {
    return window.localStorage.getItem(VIEW_KEY) === 'agenda' ? 'agenda' : 'grid'
  } catch {
    return 'grid'
  }
}

export function saveView(view: AppView) {
  try {
    window.localStorage.setItem(VIEW_KEY, view)
  } catch {
    /* ignora */
  }
}

const AGENDA_KEY = 'cronograma:agenda'

/** Opções da agenda (período, datas escolhidas e filtros), salvas para a próxima vez. */
export function loadAgendaPrefs(): AgendaPrefs {
  try {
    const raw = window.localStorage.getItem(AGENDA_KEY)
    return parseAgendaPrefs(raw ? JSON.parse(raw) : null)
  } catch {
    return parseAgendaPrefs(null)
  }
}

export function saveAgendaPrefs(prefs: AgendaPrefs) {
  try {
    window.localStorage.setItem(AGENDA_KEY, JSON.stringify(prefs))
  } catch {
    /* ignora */
  }
}

const MOBILE_SCHEDULE_OPEN_KEY = 'cronograma:mobileScheduleOpen'

/** Celular: a página do cronograma estava aberta (true) ou a lista de cronogramas (false, o padrão). */
export function loadMobileScheduleOpen(): boolean {
  try {
    return window.localStorage.getItem(MOBILE_SCHEDULE_OPEN_KEY) === 'true'
  } catch {
    return false
  }
}

export function saveMobileScheduleOpen(open: boolean) {
  try {
    window.localStorage.setItem(MOBILE_SCHEDULE_OPEN_KEY, String(open))
  } catch {
    /* ignora */
  }
}

const THEME_KEY = 'cronograma:theme'

/** Tema do app (família de cor do Tailwind, ex.: "blue"), o mesmo para todos os cronogramas. Sem tema: padrão. */
export function loadTheme(): string | undefined {
  try {
    const value = window.localStorage.getItem(THEME_KEY)
    return isThemeColor(value) ? value : undefined
  } catch {
    return undefined
  }
}

export function saveTheme(theme: string | undefined) {
  try {
    if (theme) window.localStorage.setItem(THEME_KEY, theme)
    else window.localStorage.removeItem(THEME_KEY)
  } catch {
    /* ignora */
  }
}
