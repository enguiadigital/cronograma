import App from './app'
import { useAppRoute } from './hooks/use-app-route'
import { SharedSchedulePage } from './pages/shared-schedule-page'

/**
 * Raiz das rotas: o link público de um cronograma compartilhado (`/s/{shareId}` e `/s/{shareId}/schedule`) abre a página dele, sem o app (sem
 * login, sem barra lateral e sem os dados da conta); qualquer outra rota é o app.
 */
export function Root() {
  const { route } = useAppRoute()
  return route === 'share' || route === 'share-schedule' ? <SharedSchedulePage agenda={route === 'share'} /> : <App />
}
