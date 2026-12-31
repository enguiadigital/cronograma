import { Menu } from '@base-ui/react/menu'
import { Check, Palette } from 'lucide-react'
import { useState } from 'react'
import { THEME_COLORS, tailwindShade } from '../lib/palette'
import { ActionMenu } from './action-menu'
import type { MenuEntry } from './action-menu'

/**
 * Botão "Tema" com ícone (no header da landing page): abre, abaixo, o menu com os temas — "Padrão" e as famílias
 * de cor do Tailwind (bolinha no tom 700, ✓ no atual). O tema vale para o app todo. Dentro do app, o tema fica na
 * página "Configurações" (engrenagem).
 */
export function ThemeMenu({
  value,
  onChange,
}: {
  value: string | undefined
  onChange: (theme: string | undefined) => void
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

  return (
    <ActionMenu open={open} onOpenChange={setOpen} heading="Tema" items={items} placement="below">
      <Menu.Trigger className="btn btn-ghost print:hidden">
        <Palette size={16} />
        Tema
      </Menu.Trigger>
    </ActionMenu>
  )
}
