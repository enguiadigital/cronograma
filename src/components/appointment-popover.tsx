import type { AppointmentFormProps } from '../hooks/use-appointment-form'
import { useAppointmentForm } from '../hooks/use-appointment-form'
import { useState } from 'react'
import { AnchoredPopover } from './anchored-popover'
import { slotPopoverPlacement } from './slot-popover-placement'
import type { PopoverPlacement } from './anchored-popover'

type Props = {
  /** Aberto (false = animando a saída; ao terminar, `onClosed`). */
  open?: boolean
  onClosed?: () => void
  /** O horário: a linha na lista ou o bloco na grade. */
  getAnchor: () => Element | null
} & AppointmentFormProps

/**
 * Agendar (ou editar um agendamento) num popover: de um horário da lista, no centro da tela (na horizontal), com o topo
 * no topo da linha; da grade, ao lado do bloco. No celular, um drawer. (O avulso novo abre num modal: NewAppointmentPage.)
 */
export function AppointmentPopover({ open = true, onClosed, getAnchor, ...form }: Props) {
  const { label, titleRef, fields, actions, footer } = useAppointmentForm(form)
  const { slot, onDelete, onClose } = form
  // Na lista, no centro da tela com o topo no topo da linha; na grade, ao lado do bloco (como o da atividade no
  // cronograma). (Decide ao abrir.)
  const [placement] = useState<PopoverPlacement>(() => (slot ? slotPopoverPlacement(getAnchor) : {}))
  return (
    <AnchoredPopover
      open={open}
      onClosed={onClosed}
      label={label}
      getAnchor={getAnchor}
      placement={placement}
      initialFocus={titleRef}
      onClose={onClose}
      actions={onDelete && actions}
      footer={footer}
    >
      {fields}
    </AnchoredPopover>
  )
}
