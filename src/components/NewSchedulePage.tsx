import { Dialog } from '@base-ui/react/dialog'
import { X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { gridSettingsValid } from '../lib/settingsDraft'
import { DEFAULT_SETTINGS } from '../lib/time'
import type { ScheduleSettings } from '../types'
import { GridSettingsEditor } from './GridSettingsEditor'
import { ScheduleThemePicker } from './ScheduleThemePicker'
import { TooltipButton } from './Tooltip'

type Props = {
  /** Aberta (false = animando a saída; ao terminar, `onClosed`). */
  open?: boolean
  onClosed?: () => void
  onCreate: (setup: { name: string; color: string | undefined; settings: ScheduleSettings }) => void
  /** Fechar sem criar. Ausente quando não há nenhum cronograma (é preciso criar um). */
  onCancel?: () => void
  /** Foca o campo de nome ao abrir (padrão: só quando dá para fechar). */
  focusName?: boolean
}

/**
 * Tela inteira (em branco) para criar um cronograma: nome, tema e grade (dias e período).
 * O cronograma é criado já com uma agenda. Esc ou o × fecha sem criar.
 */
export function NewSchedulePage({ open = true, onClosed, onCreate, onCancel, focusName }: Props) {
  // Monta fechada e abre no quadro seguinte: assim o Base UI anima a entrada.
  const [entered, setEntered] = useState(false)
  useEffect(() => {
    const frame = requestAnimationFrame(() => setEntered(true))
    return () => cancelAnimationFrame(frame)
  }, [])
  const [name, setName] = useState('')
  const [color, setColor] = useState<string | undefined>()
  const nameRef = useRef<HTMLInputElement>(null)
  const [settings, setSettings] = useState<ScheduleSettings>(DEFAULT_SETTINGS)
  const trimmed = name.trim()
  const valid = trimmed !== '' && gridSettingsValid(settings)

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
          // Sem cronograma nenhum, o foco não vai para o campo, para o Ctrl+Z da página desfazer a exclusão.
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
              // Destaques (botão Criar, dias escolhidos) já na cor do tema escolhido nesta tela: o cronograma ainda não
              // existe para o tema ser aplicado à página.
              style={
                { '--theme-accent': color ? `var(--color-${color}-700)` : 'var(--color-slate-900)' } as CSSProperties
              }
              onSubmit={(e) => {
                e.preventDefault()
                if (valid) onCreate({ name: trimmed, color, settings })
              }}
            >
              <div>
                <Dialog.Title className="text-2xl font-semibold text-(--theme-text-900)">Novo cronograma</Dialog.Title>
                <p className="mt-1 text-sm text-(--theme-text-500)">
                  Um cronograma tem suas próprias agendas, categorias e grade.
                </p>
              </div>

              {/* Prévia do ícone com o ✎ do tema (abre a paleta) e, ao lado, o nome. */}
              <div className="flex items-center gap-3">
                <ScheduleThemePicker name={trimmed} value={color} onChange={setColor} />
                <div className="min-w-0 flex-1">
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
                    placeholder="Ex.: Clínica, Escola, Faculdade…"
                  />
                </div>
              </div>

              <GridSettingsEditor value={settings} onChange={setSettings} outside={0} showScopeNote={false} />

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
