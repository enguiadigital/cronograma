import type { AppointmentFormProps } from '../hooks/useAppointmentForm'
import { useAppointmentForm } from '../hooks/useAppointmentForm'
import { AnchoredPopover } from './AnchoredPopover'

type Props = {
  /** Aberto (false = animando a saída; ao terminar, `onClosed`). */
  open?: boolean
  onClosed?: () => void
  /**
   * Horário na lista: o popover fica com o topo no topo da linha, no centro da tela (na horizontal). Agendamento avulso
   * novo: o botão "Novo agendamento" (o popover abre embaixo dele).
   */
  getAnchor: () => Element | null
} & AppointmentFormProps

/**
 * Agendar (ou editar um agendamento) num popover: de um horário, no centro da tela (na horizontal), com o topo no topo
 * da linha; avulso novo, embaixo do botão "Novo agendamento". No celular, um drawer.
 */
export function AppointmentPopover({ open = true, onClosed, getAnchor, ...form }: Props) {
  const { label, titleRef, fields, actions, footer } = useAppointmentForm(form)
  const { slot, onDelete, onClose } = form
  return (
    <AnchoredPopover
      open={open}
      onClosed={onClosed}
      label={label}
      getAnchor={getAnchor}
      placement={
        // Avulso novo: embaixo do botão "Novo agendamento" (à direita do header).
        !slot
          ? { side: 'bottom', align: 'end' }
          : {
        side: 'bottom',
        align: 'center',
        // Topo do popover no topo da linha…
        sideOffset: ({ anchor }) => -anchor.height,
        // …e, na horizontal, no centro da tela (não da linha, que começa depois da barra lateral).
        alignOffset: () => {
          const r = getAnchor()?.getBoundingClientRect()
          return r ? window.innerWidth / 2 - (r.left + r.width / 2) : 0
        },
            }
      }
      initialFocus={titleRef}
      onClose={onClose}
      actions={onDelete && actions}
      footer={footer}
    >
      {fields}
    </AnchoredPopover>
  )
}
