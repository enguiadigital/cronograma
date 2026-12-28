import type { AppointmentFormProps } from '../hooks/use-appointment-form'
import { useAppointmentForm } from '../hooks/use-appointment-form'
import { AnchoredPopover } from './anchored-popover'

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
 * Agendar (ou editar um agendamento) num popover: de um horário, no centro da tela (na horizontal), com o topo no topo
 * da linha; avulso novo, embaixo do botão "Novo agendamento", também no centro. No celular, um drawer.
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
      placement={{
        side: 'bottom',
        align: 'center',
        // Horário: topo do popover no topo da linha. Avulso novo: embaixo do botão "Novo agendamento".
        sideOffset: ({ anchor }) => (slot ? -anchor.height : 8),
        // Na horizontal, no centro da tela (não da linha nem do botão), igual para os dois.
        alignOffset: () => {
          const r = getAnchor()?.getBoundingClientRect()
          return r ? window.innerWidth / 2 - (r.left + r.width / 2) : 0
        },
      }}
      initialFocus={titleRef}
      onClose={onClose}
      actions={onDelete && actions}
      footer={footer}
    >
      {fields}
    </AnchoredPopover>
  )
}
