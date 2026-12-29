import { Logo } from './logo'

/** Tela de carregando (enquanto os dados ou o link compartilhado abrem): o logo no meio, animado sem parar. */
export function LoadingScreen() {
  return (
    <div role="status" className="grid min-h-dvh place-items-center bg-(--theme-bg)">
      <Logo loop className="size-14" />
      <span className="sr-only">Carregando…</span>
    </div>
  )
}
