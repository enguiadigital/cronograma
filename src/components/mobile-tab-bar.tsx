import { CalendarDays, LayoutGrid, Settings } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '../lib/misc'

export type MobileTab = 'agenda' | 'home' | 'settings'

const TABS: { value: MobileTab; label: string; icon: ReactNode }[] = [
  { value: 'agenda', label: 'Agenda', icon: <CalendarDays size={22} /> },
  { value: 'home', label: 'Profissionais', icon: <LayoutGrid size={22} /> },
  { value: 'settings', label: 'Configurações', icon: <Settings size={22} /> },
]

/**
 * Celular: barra de abas embaixo da tela, na largura toda (ícone em cima, nome embaixo), para trocar entre a agenda, a
 * lista de cronogramas e as configurações. A aba ativa fica na cor do tema.
 */
export function MobileTabBar({ value, onChange }: { value: MobileTab; onChange: (tab: MobileTab) => void }) {
  return (
    <nav
      aria-label="Seções"
      className="theme-neutral flex shrink-0 border-t border-(--theme-border) bg-white pb-[env(safe-area-inset-bottom)] print:hidden"
    >
      {TABS.map((tab) => {
        const active = tab.value === value
        return (
          <button
            key={tab.value}
            type="button"
            onClick={() => onChange(tab.value)}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex flex-1 flex-col items-center gap-1 pt-2 pb-1.5 text-xs font-medium transition-colors outline-none focus-visible:bg-slate-50',
              active ? 'text-(--theme-accent)' : 'text-(--theme-text-500) active:bg-slate-50',
            )}
          >
            {tab.icon}
            {tab.label}
          </button>
        )
      })}
    </nav>
  )
}
