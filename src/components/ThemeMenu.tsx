import { Menu } from '@base-ui/react/menu'
import { Check, Palette } from 'lucide-react'
import { useState } from 'react'
import { THEME_COLORS, tailwindShade } from '../lib/palette'
import { ActionMenu } from './ActionMenu'
import type { MenuEntry } from './ActionMenu'
import { TooltipButton } from './Tooltip'

/**
 * Quadrado "CR" (Cronogramas) na cor do tema, no canto superior esquerdo. Clique (ou botão direito) abre o menu com os
 * temas: "Padrão" e as famílias de cor do Tailwind (bolinha no tom 700, ✓ no atual). O tema vale para o app todo.
 * `variant="button"`: botão "Tema" com ícone (ex.: no header da landing page), menu abrindo abaixo.
 */
export function ThemeMenu({
  value,
  onChange,
  variant = 'square',
}: {
  value: string | undefined
  onChange: (theme: string | undefined) => void
  variant?: 'square' | 'button'
}) {
  const [open, setOpen] = useState(false)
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
    <ActionMenu open={open} onOpenChange={setOpen} heading="Tema" items={items}>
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
        className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg bg-(--theme-icon) text-xs font-semibold text-white outline-none hover:opacity-85 focus-visible:ring-2 focus-visible:ring-(--theme-icon) focus-visible:ring-offset-2 data-popup-open:opacity-85 print:hidden"
      >
        <span aria-hidden>CR</span>
      </TooltipButton>
    </ActionMenu>
  )
}
