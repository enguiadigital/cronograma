import { createRootRoute, createRoute, createRouter } from '@tanstack/react-router'
import App from './App'

/**
 * Rotas do app (TanStack Router). O App é o layout raiz e escolhe a tela pela rota ativa (ver `useAppRoute`); as
 * rotas filhas só dão a URL e os parâmetros — não têm componente próprio.
 *
 * - `/`: a landing (sem cronogramas) ou, com cronogramas, a última tela usada (agenda ou o cronograma aberto).
 * - `/landing`: a landing, sempre (com cronogramas, ganha "Abrir o app").
 * - `/agenda`: a agenda.
 * - `/schedules`: a lista de cronogramas (celular; no desktop, vai para o cronograma aberto).
 * - `/schedules/new`: a tela "Novo cronograma".
 * - `/schedules/$scheduleId`: a grade do cronograma; `?scenario=` abre um cenário que não é o principal.
 * - `/settings`: Tema e Categorias (celular: a página; desktop: o modal, sobre a agenda).
 */
const rootRoute = createRootRoute({ component: App })

const indexRoute = createRoute({ getParentRoute: () => rootRoute, path: '/' })
const landingRoute = createRoute({ getParentRoute: () => rootRoute, path: 'landing' })
const agendaRoute = createRoute({ getParentRoute: () => rootRoute, path: 'agenda' })
const schedulesRoute = createRoute({ getParentRoute: () => rootRoute, path: 'schedules' })
const newScheduleRoute = createRoute({ getParentRoute: () => schedulesRoute, path: 'new' })
const scheduleRoute = createRoute({
  getParentRoute: () => schedulesRoute,
  path: '$scheduleId',
  // `?version=`: o nome antigo (de quando os cenários se chamavam "versões"), para links guardados continuarem abrindo.
  validateSearch: (search: Record<string, unknown>): { scenario?: string } => {
    const id = search.scenario ?? search.version
    return typeof id === 'string' && id ? { scenario: id } : {}
  },
})
const schedulesIndexRoute = createRoute({ getParentRoute: () => schedulesRoute, path: '/' })
const settingsRoute = createRoute({ getParentRoute: () => rootRoute, path: 'settings' })

const routeTree = rootRoute.addChildren([
  indexRoute,
  landingRoute,
  agendaRoute,
  schedulesRoute.addChildren([schedulesIndexRoute, newScheduleRoute, scheduleRoute]),
  settingsRoute,
])

export const router = createRouter({
  routeTree,
  // Em produção o app é servido em /cronograma/ (GitHub Pages).
  // (endereço desconhecido: o App volta ao início)
  basepath: import.meta.env.BASE_URL,
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
