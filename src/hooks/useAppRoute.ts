import { useParams, useRouterState, useSearch } from '@tanstack/react-router'

/** Tela pedida pela URL (ver `src/router.tsx`); `unknown`: endereço que não existe. */
export type AppRoute = 'index' | 'landing' | 'agenda' | 'schedules' | 'new' | 'schedule' | 'settings' | 'unknown'

const ROUTES: Record<string, AppRoute> = {
  '/': 'index',
  '/landing': 'landing',
  '/agenda': 'agenda',
  '/schedules/': 'schedules',
  '/schedules/new': 'new',
  '/schedules/$scheduleId': 'schedule',
  '/settings': 'settings',
}

/** A rota ativa, com o cronograma (`/schedules/$scheduleId`) e a versão (`?version=`) pedidos na URL. */
export function useAppRoute() {
  const routeId = useRouterState({ select: (s) => s.matches.at(-1)?.routeId })
  const params: { scheduleId?: string } = useParams({ strict: false })
  const search: { version?: string } = useSearch({ strict: false })
  return {
    route: (routeId && ROUTES[routeId]) || 'unknown',
    scheduleId: params.scheduleId ?? null,
    versionId: search.version ?? null,
  }
}
