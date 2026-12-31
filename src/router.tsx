import { createRootRoute, createRoute, createRouter } from '@tanstack/react-router'
import { Root } from './root'

/**
 * Rotas do app (TanStack Router). O App é o layout raiz (fora o link público, ver `Root`) e escolhe a tela pela rota ativa (ver `useAppRoute`); as
 * rotas filhas só dão a URL e os parâmetros — não têm componente próprio.
 *
 * - `/`: a landing (página inicial), sempre, com "Abrir o app" (vai para a agenda).
 * - `?login=true` (na landing): o modal "Entrar"; sem login, as telas do app vêm para cá, com `&redirect=` (a tela
 *   aberta ao entrar).
 * - `/agenda`: a agenda.
 * - `/schedules`: a lista de cronogramas (celular; no desktop, vai para o cronograma aberto).
 * - `/schedules/new`: link antigo do "Novo profissional"; vai para `/schedules?new=schedule`.
 * - `/schedules/$scheduleId`: a grade do cronograma; `?scenario=` abre um cenário que não é o principal.
 * - `/settings`: a página Configurações (Conta); `?section=categories`, a seção Categorias.
 * - `?new=schedule` (em qualquer tela): o modal "Novo profissional", na tela toda, por cima dela.
 * - `?new=appointment` (em qualquer tela do app): o popover "Novo agendamento" (ao lado do + da barra lateral).
 * - `/s/$shareId`: os agendamentos (a agenda) de um cronograma compartilhado por link, só para ver e sem login (a
 *   página dele, fora do app); `/s/$shareId/schedule`: a grade dele.
 */
const rootRoute = createRootRoute({
  component: Root,
  // Em qualquer tela, por cima dela: `?new=schedule`, o modal "Novo profissional"; `?new=appointment`, o popover
  // "Novo agendamento" (o agendamento avulso).
  validateSearch: (search: Record<string, unknown>): { new?: 'schedule' | 'appointment' } =>
    search.new === 'schedule' || search.new === 'appointment' ? { new: search.new } : {},
})

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  // `?login=true`: o modal "Entrar", por cima da landing; `&redirect=/schedules/…`, a tela do app aberta ao entrar.
  validateSearch: (search: Record<string, unknown>): { login?: true; redirect?: string } => ({
    ...((search.login === true || search.login === 'true') && { login: true as const }),
    ...(typeof search.redirect === 'string' && /^\/(?!\/)/.test(search.redirect) && { redirect: search.redirect }),
  }),
})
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
const settingsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'settings',
  // `?section=categories`: a seção Categorias (sem ele, Conta, a primeira).
  validateSearch: (search: Record<string, unknown>): { section?: 'categories' } =>
    search.section === 'categories' ? { section: 'categories' } : {},
})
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
