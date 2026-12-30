import { createRootRoute, createRoute, createRouter } from '@tanstack/react-router'
import { Root } from './root'

/**
 * Rotas do app (TanStack Router). O App é o layout raiz (fora o link público, ver `Root`) e escolhe a tela pela rota ativa (ver `useAppRoute`); as
 * rotas filhas só dão a URL e os parâmetros — não têm componente próprio.
 *
 * - `/`: a landing (página inicial), sempre, com "Abrir o app" (vai para a agenda).
 * - `/agenda`: a agenda.
 * - `/schedules`: a lista de cronogramas (celular; no desktop, vai para o cronograma aberto).
 * - `/schedules/new`: link antigo do "Novo profissional"; vai para `/schedules?new=schedule`.
 * - `/schedules/$scheduleId`: a grade do cronograma; `?scenario=` abre um cenário que não é o principal.
 * - `/settings`: no celular, a página Configurações; no desktop, vai para a agenda com o modal aberto.
 * - `?settings=account|categories` (em qualquer tela): o modal Configurações aberto nessa seção.
 * - `?new=schedule` (em qualquer tela): o modal "Novo profissional", na tela toda, por cima dela.
 * - `/s/$shareId`: os agendamentos (a agenda) de um cronograma compartilhado por link, só para ver e sem login (a
 *   página dele, fora do app); `/s/$shareId/schedule`: a grade dele.
 */
/** Seções do modal Configurações que podem vir na URL (`?settings=`). */
const SETTINGS_PARAM = ['account', 'categories'] as const

const rootRoute = createRootRoute({
  component: Root,
  // Em qualquer tela, por cima dela: `?settings=account|categories`, o modal Configurações aberto nessa seção;
  // `?new=schedule`, o modal "Novo profissional".
  validateSearch: (
    search: Record<string, unknown>,
  ): { settings?: (typeof SETTINGS_PARAM)[number]; new?: 'schedule' } => {
    const section = SETTINGS_PARAM.find((s) => s === search.settings)
    return { ...(section && { settings: section }), ...(search.new === 'schedule' && { new: 'schedule' as const }) }
  },
})

const indexRoute = createRoute({ getParentRoute: () => rootRoute, path: '/' })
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
const shareRoute = createRoute({ getParentRoute: () => rootRoute, path: 's/$shareId' })
const shareIndexRoute = createRoute({ getParentRoute: () => shareRoute, path: '/' })
const shareScheduleRoute = createRoute({ getParentRoute: () => shareRoute, path: 'schedule' })

const routeTree = rootRoute.addChildren([
  indexRoute,
  agendaRoute,
  schedulesRoute.addChildren([schedulesIndexRoute, newScheduleRoute, scheduleRoute]),
  settingsRoute,
  shareRoute.addChildren([shareIndexRoute, shareScheduleRoute]),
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
