import { Check, Pencil, Star, Trash2 } from 'lucide-react'
import { useRef } from 'react'
import type { ReactNode } from 'react'
import { ActionMenu } from './action-menu'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Nome do cenário (título do menu). */
  heading: string
  /** É o principal: "Usar na agenda" fica marcado e "Excluir" desligado. */
  main: boolean
  onSetMain: () => void
  /** "Renomear": o nome vira um campo (o foco vai para ele, não volta ao gatilho). */
  onRename: () => void
  onRemove: () => void
  /** O gatilho (`<Menu.Trigger>`); sem ele, abre em `anchor`. */
  children?: ReactNode
  anchor?: { getBoundingClientRect: () => DOMRect }
  placement?: 'right' | 'below'
}

/** Menu de um cenário (abas do rodapé da grade): Usar na agenda, Renomear e Excluir. */
export function ScenarioMenu({
  open,
  onOpenChange,
  heading,
  main,
  onSetMain,
  onRename,
  onRemove,
  children,
  anchor,
  placement,
}: Props) {
  /** "Renomear" leva o foco para o campo do nome: ao fechar, o menu não devolve o foco ao gatilho. */
  const toRenameRef = useRef(false)
  return (
    <ActionMenu
      open={open}
      onOpenChange={(next) => onOpenChange(next)}
      heading={heading}
      anchor={anchor}
      placement={placement}
      items={[
        {
          label: 'Usar na agenda',
          icon: <Star size={15} />,
          onSelect: onSetMain,
          disabled: main,
          trailing: main ? <Check size={15} /> : undefined,
        },
        {
          label: 'Renomear',
          icon: <Pencil size={15} />,
          onSelect: () => {
            toRenameRef.current = true
            onRename()
          },
        },
        'separator',
        {
          // O principal não pode ser excluído: antes, escolha outro como principal.
          label: main ? 'Excluir (é o principal)' : 'Excluir',
          icon: <Trash2 size={15} />,
          onSelect: onRemove,
          disabled: main,
          danger: true,
        },
      ]}
      finalFocus={() => {
        const keep = !toRenameRef.current
        toRenameRef.current = false
        return keep
      }}
    >
      {children}
    </ActionMenu>
  )
}
