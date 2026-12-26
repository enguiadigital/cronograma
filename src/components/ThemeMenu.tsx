import { Menu } from '@base-ui/react/menu'
import { Check, Palette, Tags } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'
import { THEME_COLORS, tailwindShade } from '../lib/palette'
import { ActionMenu } from './ActionMenu'
import type { MenuEntry } from './ActionMenu'
import { Logo } from './Logo'
import { TooltipButton } from './Tooltip'

/**
 * Logo do app (nas cores do tema), no canto superior esquerdo. Clique (ou botão direito) abre o menu com os
 * temas: "Padrão" e as famílias de cor do Tailwind (bolinha no tom 700, ✓ no atual). O tema vale para o app todo.
 * `variant="button"`: botão "Tema" com ícone (ex.: no header da landing page), menu abrindo abaixo.
 * Com `onManageCategories`, o menu do logo (celular) também ganha "Gerenciar categorias", no fim (abre o modal
 * "Configurações" na seção Categorias).
 */
export function ThemeMenu({
  value,
  onChange,
  variant = 'square',
  onManageCategories,
}: {
  value: string | undefined
  onChange: (theme: string | undefined) => void
  variant?: 'square' | 'button'
  /** Abre o modal "Configurações" na seção Categorias. */
  onManageCategories?: () => void
}) {
  const [open, setOpen] = useState(false)
  /** "Gerenciar categorias" leva o foco para o modal: ao fechar, o menu não devolve o foco ao botão. */
  const toModalRef = useRef(false)
  const finalFocus = useCallback(() => {
    const keep = !toModalRef.current
    toModalRef.current = false
    return keep
  }, [])
  const categoriesItem: MenuEntry[] = onManageCategories
    ? [
        {
          label: 'Gerenciar categorias',
          icon: <Tags size={15} />,
          onSelect: () => {
            toModalRef.current = true
            onManageCategories()
          },
        },
      ]
    : []
  const items: MenuEntry[] = [{ key: undefined, name: 'Padrão' }, ...THEME_COLORS].map((theme) => ({
    label: theme.name,
    icon: (
      <span
        aria-hidden
        className="size-3.5 shrink-0 rounded-full"
        style={{ backgroundColor: theme.key ? tailwindShade(theme.key, 700) : 'var(--color-slate-900)' }}
      />
    ),
    trailing: value === theme.key ? <Check size={15} className="text-(--theme-text-900)" /> : undefined,
    onSelect: () => onChange(theme.key),
  }))

  if (variant === 'button') {
    return (
      <ActionMenu open={open} onOpenChange={setOpen} heading="Tema" items={items} placement="below">
        <Menu.Trigger className="btn btn-ghost print:hidden">
          <Palette size={16} />
          Tema
        </Menu.Trigger>
      </ActionMenu>
    )
  }

  return (
    <ActionMenu
      open={open}
      onOpenChange={setOpen}
      heading="Tema"
      items={onManageCategories ? [...items, 'separator', ...categoriesItem] : items}
      finalFocus={finalFocus}
    >
      <TooltipButton
        render={<Menu.Trigger />}
        content="Tema"
        side="right"
        tooltipDisabled={open}
        aria-label="Tema"
        onContextMenu={(e) => {
          e.preventDefault()
          setOpen(true)
        }}
        className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg outline-none hover:opacity-85 focus-visible:ring-2 focus-visible:ring-(--theme-icon) focus-visible:ring-offset-2 data-popup-open:opacity-85 print:hidden"
      >
        <Logo className="size-9" />
      </TooltipButton>
    </ActionMenu>
  )
}
