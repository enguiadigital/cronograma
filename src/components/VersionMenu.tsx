import { Check, Pencil, Star, Trash2 } from 'lucide-react'
import { useRef } from 'react'
import type { ReactNode } from 'react'
import { ActionMenu } from './ActionMenu'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Nome da versão (título do menu). */
  heading: string
  /** É a principal: "Usar na agenda" fica marcado e "Excluir" desligado. */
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

/** Menu de uma versão (abas do rodapé da grade e "Mais detalhes" → Versões): Usar na agenda, Renomear e Excluir. */
export function VersionMenu({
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
          // A principal não pode ser excluída: antes, escolha outra como principal.
          label: main ? 'Excluir (é a principal)' : 'Excluir',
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
