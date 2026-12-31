import { Dialog } from '@base-ui/react/dialog'
import { X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Logo } from '../components/logo'
import { TooltipButton } from '../components/tooltip'

type Props = {
  /** Aberto (false = animando a saída; ao terminar, `onClosed`). */
  open?: boolean
  onClosed?: () => void
  /** Entra com o Google: resolve `true` ao entrar, `false` se a janela do Google foi fechada; erro: não conseguiu. */
  onSignIn: () => Promise<boolean>
  /** Fechar sem entrar (Esc ou ×). */
  onClose: () => void
}

/**
 * Modal "Entrar", na tela toda (aberto por `?login=true`, por cima da landing), no visual do "Novo profissional": o
 * logo, o título e "Entrar com o Google". Sem login, as telas do app trazem para cá (e, ao entrar, o app abre a tela
 * pedida). Esc ou o × fecham.
 */
export function LoginPage({ open = true, onClosed, onSignIn, onClose }: Props) {
  // Monta fechado e abre no quadro seguinte: assim o Base UI anima a entrada.
  const [entered, setEntered] = useState(false)
  useEffect(() => {
    const frame = requestAnimationFrame(() => setEntered(true))
    return () => cancelAnimationFrame(frame)
  }, [])
  const [busy, setBusy] = useState(false)
  const popupRef = useRef<HTMLDivElement>(null)
  const [error, setError] = useState<string | null>(null)

  const signIn = () => {
    setBusy(true)
    setError(null)
    onSignIn()
      .catch((e) => {
        console.error('Não foi possível entrar.', e)
        setError('Não foi possível entrar. Tente de novo.')
      })
      .finally(() => setBusy(false))
  }

  return (
    <Dialog.Root
      open={open && entered}
      onOpenChange={(next) => !next && onClose()}
      onOpenChangeComplete={(isOpen) => {
        if (!isOpen && entered) onClosed?.()
      }}
      disablePointerDismissal
    >
      <Dialog.Portal>
        <Dialog.Popup
          data-modal
          // O foco vai para o próprio modal (Esc fecha; Tab chega ao botão), sem destacar nenhum botão ao abrir.
          ref={popupRef}
          initialFocus={popupRef}
          className="theme-neutral fixed inset-0 z-50 overflow-y-auto bg-white outline-none transition-[opacity,translate] duration-200 ease-out data-ending-style:translate-y-2 data-ending-style:opacity-0 data-starting-style:translate-y-2 data-starting-style:opacity-0 print:hidden"
        >
          <TooltipButton
            render={<Dialog.Close />}
            content="Fechar"
            side="bottom"
            className="btn-icon fixed top-3 right-3 sm:top-4 sm:right-4"
            aria-label="Fechar"
          >
            <X size={20} />
          </TooltipButton>
          <div className="mx-auto flex min-h-full max-w-lg flex-col px-5 py-6 sm:py-12">
            <div className="mt-10 flex flex-col gap-10">
              <div>
                <Logo className="size-12" />
                <Dialog.Title className="mt-6 text-2xl font-semibold text-(--theme-text-900)">Entrar</Dialog.Title>
              </div>
              <div>
                <button type="button" onClick={signIn} disabled={busy} className="btn btn-primary">
                  <GoogleIcon />
                  {busy ? 'Entrando…' : 'Entrar com o Google'}
                </button>
                {error && (
                  <p role="alert" className="mt-3 text-sm text-red-600">
                    {error}
                  </p>
                )}
              </div>
            </div>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** O "G" do Google, em branco (no botão escuro). */
function GoogleIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-4 shrink-0" fill="currentColor">
      <path d="M21.35 11.1H12v2.98h5.35c-.23 1.42-1.66 4.17-5.35 4.17-3.22 0-5.85-2.67-5.85-5.95S8.78 6.35 12 6.35c1.83 0 3.06.78 3.76 1.45l2.57-2.47C16.68 3.79 14.53 2.8 12 2.8 6.92 2.8 2.8 6.92 2.8 12s4.12 9.2 9.2 9.2c5.31 0 8.83-3.73 8.83-8.99 0-.6-.07-1.06-.15-1.51Z" />
    </svg>
  )
}
