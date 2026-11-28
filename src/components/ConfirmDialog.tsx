import { AlertDialog } from '@base-ui/react/alert-dialog'
import { useCallback, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ConfirmContext } from '../hooks/useConfirm'
import type { Confirm, ConfirmOptions } from '../hooks/useConfirm'
import { cn } from '../lib/misc'

/**
 * Diálogo de confirmação do app (AlertDialog do Base UI), no lugar do `confirm()` nativo. Fica por cima de tudo,
 * inclusive dos modais (ex.: confirmar ao salvar as configurações). Uma confirmação por vez: pedir outra com uma
 * aberta cancela a anterior.
 */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  // As opções ficam guardadas ao fechar, para o texto não sumir durante a animação de saída.
  const [options, setOptions] = useState<ConfirmOptions | null>(null)
  const resolveRef = useRef<((ok: boolean) => void) | null>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const confirmRef = useRef<HTMLButtonElement>(null)

  const finish = (ok: boolean) => {
    resolveRef.current?.(ok)
    resolveRef.current = null
    setOpen(false)
  }

  const confirm = useCallback<Confirm>((next) => {
    resolveRef.current?.(false)
    setOptions(next)
    setOpen(true)
    return new Promise<boolean>((resolve) => {
      resolveRef.current = resolve
    })
  }, [])

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <AlertDialog.Root open={open} onOpenChange={(next) => !next && finish(false)}>
        <AlertDialog.Portal>
          <AlertDialog.Backdrop className="fixed inset-0 z-80 bg-slate-900/40 backdrop-blur-[1px] transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 print:hidden" />
          <AlertDialog.Popup
            // Marca de modal aberto: popovers por baixo não fecham com cliques/Esc nele, e os atalhos da grade param.
            data-modal
            initialFocus={options?.danger ? cancelRef : confirmRef}
            className="theme-neutral fixed inset-0 z-80 m-auto h-fit w-[min(26rem,calc(100vw-2rem))] rounded-2xl bg-white p-5 shadow-xl outline-none transition-[scale,opacity] duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 print:hidden"
          >
            <AlertDialog.Title className="text-base font-semibold text-(--theme-text-900)">
              {options?.title}
            </AlertDialog.Title>
            <AlertDialog.Description className="mt-2 text-sm text-(--theme-text-600)">
              {options?.message}
            </AlertDialog.Description>
            <div className="mt-5 flex justify-end gap-2">
              <button ref={cancelRef} type="button" onClick={() => finish(false)} className="btn btn-secondary">
                {options?.cancelLabel ?? 'Cancelar'}
              </button>
              <button
                ref={confirmRef}
                type="button"
                onClick={() => finish(true)}
                className={cn(
                  'btn',
                  options?.danger ? 'bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-400' : 'btn-primary',
                )}
              >
                {options?.confirmLabel ?? 'Confirmar'}
              </button>
            </div>
          </AlertDialog.Popup>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </ConfirmContext.Provider>
  )
}
