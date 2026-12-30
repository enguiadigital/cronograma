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
  /**
   * Horário na lista: o popover fica com o topo no topo da linha. Agendamento avulso novo: o botão "Novo agendamento"
   * (o popover abre embaixo dele). Nos dois, no centro da tela (na horizontal).
   */
  getAnchor: () => Element | null
} & AppointmentFormProps

/**
 * Agendar (ou editar um agendamento) num popover: de um horário da lista, no centro da tela (na horizontal), com o topo
 * no topo da linha; da grade, ao lado do bloco; avulso novo, embaixo do botão "Novo agendamento", no centro. No celular,
 * um drawer.
 */
export function AppointmentPopover({ open = true, onClosed, getAnchor, ...form }: Props) {
  const { label, titleRef, fields, actions, footer } = useAppointmentForm(form)
  const { slot, onDelete, onClose } = form
  // Horário: na lista, no centro da tela com o topo no topo da linha; na grade, ao lado do bloco (como o da atividade
  // no cronograma). Avulso novo: embaixo do botão "Novo agendamento", no centro da tela. (Decide ao abrir.)
  const [placement] = useState<PopoverPlacement>(() =>
    slot
      ? slotPopoverPlacement(getAnchor)
      : {
          side: 'bottom',
          align: 'center',
          sideOffset: 8,
          alignOffset: () => {
            const r = getAnchor()?.getBoundingClientRect()
            return r ? window.innerWidth / 2 - (r.left + r.width / 2) : 0
          },
        },
  )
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
