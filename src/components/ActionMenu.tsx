import { Menu } from '@base-ui/react/menu'
import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '../lib/misc'

type MenuItem = {
  label: string
  icon?: ReactNode
  onSelect: () => void
  danger?: boolean
  disabled?: boolean
  /** Conteúdo à direita do rótulo (ex.: ✓ no item atual). */
  trailing?: ReactNode
}

/** Item que abre um submenu ao lado (pode conter outros submenus). */
type MenuSubmenu = {
  label: string
  icon?: ReactNode
  submenu: MenuEntry[]
}

/** Item do menu, submenu ou uma linha divisória. */
export type MenuEntry = MenuItem | MenuSubmenu | 'separator'

type Props = {
  open: boolean
  onOpenChange: (open: boolean, details: Menu.Root.ChangeEventDetails) => void
  items: MenuEntry[]
  /** Título no topo do menu: texto (ex.: o nome do cronograma) ou um cabeçalho próprio (ex.: ícone + nome). */
  heading?: ReactNode
  /** O gatilho: um `<Menu.Trigger>` (pode ser composto com um tooltip). */
  children?: ReactNode
  /**
   * Sem gatilho: abre neste ponto (ex.: menu de contexto, onde foi o clique com o botão direito),
   * abaixo e à direita dele.
   */
  anchor?: { getBoundingClientRect: () => DOMRect }
  /** Para onde vai o foco ao fechar (padrão: de volta ao gatilho). `false` deixa onde estiver. */
  finalFocus?: () => boolean
  /** Com gatilho: à direita dele (padrão) ou abaixo, centralizado (ex.: no header). */
  placement?: 'right' | 'below'
}

const popupClass =
  // `theme-neutral`: menus sempre nas cores padrão (fundo branco, bordas e textos cinza), sem a cor do cronograma.
  'theme-neutral min-w-60 origin-(--transform-origin) rounded-xl border border-(--theme-border) bg-white p-1 shadow-lg outline-none transition-[scale,opacity] duration-100 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 print:hidden'
const itemClass =
  'flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm whitespace-nowrap outline-none select-none data-disabled:cursor-not-allowed data-disabled:opacity-40'

function Entries({ items }: { items: MenuEntry[] }) {
  return items.map((item, i) =>
    item === 'separator' ? (
      <Menu.Separator key={`sep-${i}`} className="-mx-1 my-1 h-px bg-slate-100" />
    ) : 'submenu' in item ? (
      <Menu.SubmenuRoot key={item.label}>
        <Menu.SubmenuTrigger
          className={cn(itemClass, 'text-(--theme-text-700) data-highlighted:bg-slate-100 data-popup-open:bg-slate-100')}
        >
          {item.icon}
          {item.label}
          <ChevronRight size={15} className="ml-auto pl-1 text-(--theme-text-400)" />
        </Menu.SubmenuTrigger>
        <Menu.Portal>
          <Menu.Positioner className="z-60 outline-none" sideOffset={4} alignOffset={-5}>
            <Menu.Popup className={cn(popupClass, 'max-h-(--available-height) min-w-56 overflow-y-auto')}>
              <Entries items={item.submenu} />
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.SubmenuRoot>
    ) : (
      <Menu.Item
        key={item.label}
        disabled={item.disabled}
        onClick={item.onSelect}
        className={cn(
          itemClass,
          item.danger
            ? 'text-red-600 data-highlighted:bg-red-50'
            : 'text-(--theme-text-700) data-highlighted:bg-slate-100 data-highlighted:text-(--theme-text-900)',
        )}
      >
        {item.icon}
        <span className="min-w-0 flex-1 truncate">{item.label}</span>
        {item.trailing}
      </Menu.Item>
    ),
  )
}

/**
 * Menu de ações (Base UI Menu) aberto ao lado do gatilho, à direita. Controlado por `open`/`onOpenChange`,
 * para o gatilho poder decidir quando abrir (ex.: só no cronograma já aberto, ou pelo botão direito).
 * Itens com `submenu` abrem um submenu ao lado (hover, clique ou →), recursivamente.
 */
export function ActionMenu({
  open,
  onOpenChange,
  items,
  heading,
  children,
  anchor,
  finalFocus,
  placement = 'right',
}: Props) {
  return (
    <Menu.Root open={open} onOpenChange={onOpenChange}>
      {children}
      <Menu.Portal>
        <Menu.Positioner
          className="z-60 outline-none"
          anchor={anchor}
          side={anchor || placement === 'below' ? 'bottom' : 'right'}
          align={!anchor && placement === 'below' ? 'center' : 'start'}
          sideOffset={anchor ? 2 : placement === 'below' ? 6 : 8}
          collisionPadding={8}
        >
          <Menu.Popup className={popupClass} finalFocus={finalFocus} onContextMenu={(e) => e.preventDefault()}>
            {heading ? (
              <Menu.Group>
                <Menu.GroupLabel
                  className={
                    typeof heading === 'string'
                      ? 'truncate px-2.5 pt-1.5 pb-1 text-xs font-semibold text-(--theme-text-500)'
                      : undefined
                  }
                >
                  {heading}
                </Menu.GroupLabel>
                <Entries items={items} />
              </Menu.Group>
            ) : (
              <Entries items={items} />
            )}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
