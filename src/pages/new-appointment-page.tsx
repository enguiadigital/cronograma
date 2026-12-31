import { Dialog } from '@base-ui/react/dialog'
import { X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { TooltipButton } from '../components/tooltip'
import type { AppointmentFormProps } from '../hooks/use-appointment-form'
import { useAppointmentForm } from '../hooks/use-appointment-form'

type Props = {
  /** Aberto (false = animando a saída; ao terminar, `onClosed`). */
  open?: boolean
  onClosed?: () => void
} & Omit<AppointmentFormProps, 'slot' | 'onDelete'>

/**
 * Modal "Novo agendamento" (o agendamento avulso), na tela toda, como o "Novo profissional" (aberto por
 * `?new=appointment`, por cima da tela atual): os campos do agendamento (título, data e horário, profissional,
 * categoria…) e, embaixo, Cancelar e Agendar. Esc, o × ou Cancelar fecham sem agendar.
 */
export function NewAppointmentPage({ open = true, onClosed, ...form }: Props) {
  // Monta fechado e abre no quadro seguinte: assim o Base UI anima a entrada.
  const [entered, setEntered] = useState(false)
  useEffect(() => {
    const frame = requestAnimationFrame(() => setEntered(true))
    return () => cancelAnimationFrame(frame)
  }, [])
  const { label, titleRef, fields, footer } = useAppointmentForm({ ...form, slot: null })

  return (
    <Dialog.Root
      open={open && entered}
      onOpenChange={(next) => !next && form.onClose()}
      onOpenChangeComplete={(isOpen) => {
        if (!isOpen && entered) onClosed?.()
      }}
      disablePointerDismissal
    >
      <Dialog.Portal>
        <Dialog.Popup
          data-modal
          initialFocus={titleRef}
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
            <div className="mt-10 flex flex-1 flex-col gap-10">
              <Dialog.Title className="text-2xl font-semibold text-(--theme-text-900)">{label}</Dialog.Title>
              {fields}
              <div className="flex justify-end gap-2">{footer}</div>
            </div>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
