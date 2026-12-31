import { useParams, useRouterState, useSearch } from '@tanstack/react-router'
import { SETTINGS_SECTIONS } from '../components/settings-sections'

/** Tela pedida pela URL (ver `src/router.tsx`); `unknown`: endereço que não existe. */
export type AppRoute =
  'index' | 'agenda' | 'schedules' | 'new' | 'schedule' | 'settings' | 'share' | 'share-schedule' | 'unknown'

const ROUTES: Record<string, AppRoute> = {
  '/': 'index',
  '/agenda': 'agenda',
  '/schedules/': 'schedules',
  '/schedules/new': 'new',
  '/schedules/$scheduleId': 'schedule',
  '/settings': 'settings',
  '/s/$shareId/': 'share',
  '/s/$shareId/schedule': 'share-schedule',
}

/**
 * A rota ativa, com o cronograma (`/schedules/$scheduleId`), o cenário (`?scenario=`) e a seção das Configurações
 * (`/settings?section=`) e o modal "Novo profissional" (`?new=schedule`) pedidos na URL.
 */
export function useAppRoute() {
  const routeId = useRouterState({ select: (s) => s.matches.at(-1)?.routeId })
  const params: { scheduleId?: string } = useParams({ strict: false })
  const search: { scenario?: unknown; section?: unknown; new?: unknown; login?: unknown; redirect?: unknown } =
    useSearch({ strict: false })
  return {
    route: (routeId && ROUTES[routeId]) || 'unknown',
    scheduleId: params.scheduleId ?? null,
    scenarioId: typeof search.scenario === 'string' && search.scenario ? search.scenario : null,
    /** Seção da página Configurações (`/settings?section=`; sem ele, ou com um valor que não existe, a primeira). */
    settingsSection: SETTINGS_SECTIONS.find((s) => s.id === search.section)?.id ?? SETTINGS_SECTIONS[0].id,
    /** Modal "Novo profissional" aberto pela URL (`?new=schedule`). */
    newSchedule: search.new === 'schedule',
    /** Popover "Novo agendamento" aberto pela URL (`?new=appointment`). */
    newAppointment: search.new === 'appointment',
    /** Modal "Entrar" aberto pela URL (`/?login=true`). */
    loginOpen: search.login === true,
    /** Modal "Entrar": a tela aberta ao entrar (`&redirect=`), ou null. */
    loginRedirect: typeof search.redirect === 'string' ? search.redirect : null,
  }
}
