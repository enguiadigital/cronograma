import { Dialog } from '@base-ui/react/dialog'
import { X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { gridSettingsValid } from '../lib/settingsDraft'
import { defaultGrid } from '../lib/time'
import type { GridSettings } from '../types'
import { GridSettingsEditor } from './GridSettingsEditor'
import { TooltipButton } from './Tooltip'

type Props = {
  /** Aberta (false = animando a saída; ao terminar, `onClosed`). */
  open?: boolean
  onClosed?: () => void
  onCreate: (setup: { name: string; grid: GridSettings }) => void
  /** Fechar sem criar. Ausente quando não há nenhum cronograma (é preciso criar um). */
  onCancel?: () => void
  /** Foca o campo de nome ao abrir (padrão: só quando dá para fechar). */
  focusName?: boolean
}

/**
 * Tela inteira (em branco) para criar um cronograma: nome e grade (dias e período).
 * Esc ou o × fecha sem criar.
 */
export function NewSchedulePage({ open = true, onClosed, onCreate, onCancel, focusName }: Props) {
  // Monta fechada e abre no quadro seguinte: assim o Base UI anima a entrada.
  const [entered, setEntered] = useState(false)
  useEffect(() => {
    const frame = requestAnimationFrame(() => setEntered(true))
    return () => cancelAnimationFrame(frame)
  }, [])
  const [name, setName] = useState('')
  const nameRef = useRef<HTMLInputElement>(null)
  const [grid, setGrid] = useState<GridSettings>(defaultGrid)
  const trimmed = name.trim()
  const valid = trimmed !== '' && gridSettingsValid(grid)

  return (
    // Dialog do Base UI ocupando a tela toda. Sem `onCancel` (nenhum cronograma existe), não fecha com Esc.
    <Dialog.Root
      open={open && entered}
      onOpenChange={(next) => !next && onCancel?.()}
      onOpenChangeComplete={(isOpen) => {
        if (!isOpen && entered) onClosed?.()
      }}
      disablePointerDismissal
    >
      <Dialog.Portal>
        <Dialog.Popup
          // Sem cronograma nenhum e com algo para desfazer, o foco não vai para o campo, para o Ctrl+Z da página desfazer.
          data-modal
          initialFocus={(focusName ?? !!onCancel) ? nameRef : false}
          className="theme-neutral fixed inset-0 z-50 overflow-y-auto bg-white outline-none transition-[opacity,translate] duration-200 ease-out data-ending-style:translate-y-2 data-ending-style:opacity-0 data-starting-style:translate-y-2 data-starting-style:opacity-0 print:hidden"
        >
          {onCancel && (
            <TooltipButton
              render={<Dialog.Close />}
              content="Fechar"
              side="bottom"
              className="btn-icon fixed top-3 right-3 sm:top-4 sm:right-4"
              aria-label="Fechar"
            >
              <X size={20} />
            </TooltipButton>
          )}
          <div className="mx-auto flex min-h-full max-w-lg flex-col px-5 py-6 sm:py-12">
            <form
              className="mt-10 flex flex-1 flex-col gap-10"
              onSubmit={(e) => {
                e.preventDefault()
                if (valid) onCreate({ name: trimmed, grid })
              }}
            >
              <Dialog.Title className="text-2xl font-semibold text-(--theme-text-900)">Novo cronograma</Dialog.Title>

              <div>
                <label htmlFor="new-schedule-name" className="label">
                  Nome
                </label>
                <input
                  id="new-schedule-name"
                  className="input"
                  value={name}
                  maxLength={60}
                  ref={nameRef}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex.: Ana, Sala 2, Equipe de vendas…"
                />
              </div>

              <GridSettingsEditor value={grid} onChange={setGrid} outside={0} />

              <div className="flex justify-end gap-2">
                {onCancel && (
                  <button type="button" onClick={onCancel} className="btn btn-secondary">
                    Cancelar
                  </button>
                )}
                <button type="submit" disabled={!valid} className="btn btn-primary">
                  Criar cronograma
                </button>
              </div>
            </form>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
