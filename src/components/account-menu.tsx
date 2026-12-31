import { Menu } from '@base-ui/react/menu'
import { Check, CircleUserRound, LogIn, LogOut, Palette } from 'lucide-react'
import { useState } from 'react'
import { signInWithGoogle, signOutOfGoogle, useAuth } from '../hooks/use-auth'
import { cn } from '../lib/misc'
import { THEME_COLORS, tailwindShade } from '../lib/palette'
import { ActionMenu } from './action-menu'
import type { MenuEntry } from './action-menu'
import { TooltipButton } from './tooltip'

/**
 * A conta, no fim da barra lateral (no celular, à direita do header das Configurações): a foto (ou a inicial) abre o
 * menu com o nome e o e-mail em cima, o **Tema** (submenu: "Padrão" e as cores do Tailwind, ✓ no atual, aplicado na
 * hora) e **Sair da conta** (sem login: **Entrar com o Google**; sem o Firebase configurado, só o tema).
 */
export function AccountMenu({
  theme,
  onThemeChange,
  onError,
  placement = 'right',
}: {
  theme: string | undefined
  onThemeChange: (theme: string | undefined) => void
  /** Falha ao entrar ou sair (ex.: um aviso). */
  onError?: (message: string) => void
  /** À direita do botão (barra lateral) ou abaixo (header). */
  placement?: 'right' | 'below'
}) {
  const auth = useAuth()
  const [open, setOpen] = useState(false)
  const user = auth.status === 'signed-in' ? auth.user : null

  const run = (action: () => Promise<unknown>, failure: string) =>
    void action().catch((e) => {
      console.error(failure, e)
      onError?.(failure)
    })

  const themes: MenuEntry[] = [{ key: undefined, name: 'Padrão' }, ...THEME_COLORS].map((t) => ({
    label: t.name,
    icon: (
      <span
        aria-hidden
        className="size-3.5 shrink-0 rounded-full"
        style={{ backgroundColor: t.key ? tailwindShade(t.key, 700) : 'var(--color-slate-900)' }}
      />
    ),
    trailing: theme === t.key ? <Check size={15} className="text-(--theme-text-900)" /> : undefined,
    onSelect: () => onThemeChange(t.key),
  }))

  const items: MenuEntry[] = [{ label: 'Tema', icon: <Palette size={15} />, submenu: themes }]
  if (user)
    items.push('separator', {
      label: 'Sair da conta',
      icon: <LogOut size={15} />,
      onSelect: () => run(signOutOfGoogle, 'Não foi possível sair da conta.'),
    })
  else if (auth.status === 'signed-out')
    items.push('separator', {
      label: 'Entrar com o Google',
      icon: <LogIn size={15} />,
      onSelect: () => run(signInWithGoogle, 'Não foi possível entrar. Tente de novo.'),
    })

  const label = user ? (user.name ?? user.email ?? 'Conta') : 'Conta'
  const heading = user && (
    // (o nome e o e-mail, separados dos itens por uma linha)
    <div className="-mx-1 mb-1 min-w-0 border-b border-slate-100 px-3.5 pt-1.5 pb-2">
      <p className="truncate text-sm font-medium text-(--theme-text-900)">{user.name ?? 'Conta do Google'}</p>
      {user.email && <p className="truncate text-xs font-normal text-(--theme-text-500)">{user.email}</p>}
    </div>
  )

  return (
    <ActionMenu open={open} onOpenChange={setOpen} heading={heading || undefined} items={items} placement={placement}>
      <TooltipButton
        render={<Menu.Trigger />}
        content={label}
        side={placement === 'right' ? 'right' : 'bottom'}
        tooltipDisabled={open}
        aria-label={user ? `Conta: ${label}` : 'Conta'}
        className={cn(
          // A área de clique tem 36px (como os ícones da barra); a foto (ou a inicial), 32px no meio, com o aro.
          'group grid size-9 shrink-0 cursor-pointer place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-(--theme-icon)',
          !user &&
            'text-(--theme-text-500) hover:bg-white hover:text-(--theme-icon) data-popup-open:bg-white data-popup-open:text-(--theme-icon)',
        )}
      >
        {user?.photoURL ? (
          <img
            src={user.photoURL}
            alt=""
            referrerPolicy="no-referrer"
            className={cn(avatarClass, 'bg-slate-100 object-cover')}
          />
        ) : user ? (
          <span
            aria-hidden
            className={cn(
              avatarClass,
              'grid place-items-center bg-white text-xs font-semibold text-(--theme-text-600)',
            )}
          >
            {label.slice(0, 1).toUpperCase()}
          </span>
        ) : (
          <CircleUserRound size={20} />
        )}
      </TooltipButton>
    </ActionMenu>
  )
}

/** A foto (ou a inicial) da conta: 32px, com o aro cinza (na cor do ícone no hover e com o menu aberto). */
const avatarClass =
  'size-8 rounded-full ring-1 ring-(--theme-border-strong) transition group-hover:ring-(--theme-icon)/60 group-data-popup-open:ring-2 group-data-popup-open:ring-(--theme-icon)'
