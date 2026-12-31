import { CalendarDays, Settings, Users } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '../lib/misc'
import { Logo } from './logo'
import { TooltipButton, TooltipProvider } from './tooltip'

type Props = {
  /** Seção aberta, com o ícone marcado: a agenda, os profissionais (a lista ou o cronograma de um deles) ou as configurações. */
  section: 'agenda' | 'schedules' | 'settings'
  onOpenAgenda: () => void
  /** Ícone dos profissionais: abre a lista. */
  onOpenSchedules: () => void
  /** Engrenagem: abre a página Configurações (as categorias). */
  onOpenSettings: () => void
  /** No fim da barra: a conta (o menu com o tema e "Sair da conta"). */
  account?: ReactNode
}

/**
 * Barra lateral só com ícones: no topo, o logo (abre a agenda) e os ícones da agenda, dos profissionais e a engrenagem
 * das configurações; no fim, a conta (AccountMenu: tema e sair). As bolinhas dos profissionais ficam na tela do cronograma (ScheduleSwitcher), à esquerda da grade;
 * o novo agendamento, no + do header da agenda.
 */
export function ScheduleSidebar({ section, onOpenAgenda, onOpenSchedules, onOpenSettings, account }: Props) {
  /** Um ícone da barra (uma seção), todos no mesmo estilo. */
  const iconButton = ({
    label,
    active,
    onClick,
    Icon,
  }: {
    label: string
    active: boolean
    onClick: () => void
    Icon: LucideIcon
  }) => (
    <TooltipButton
      key={label}
      content={label}
      side="right"
      aria-label={label}
      aria-current={active ? 'page' : undefined}
      onClick={onClick}
      className={cn(
        'grid size-9 shrink-0 cursor-pointer place-items-center rounded-full outline-none hover:bg-white hover:text-(--theme-icon) focus-visible:ring-2 focus-visible:ring-(--theme-icon)',
        active ? 'bg-white text-(--theme-icon)' : 'text-(--theme-text-500)',
      )}
    >
      <Icon size={18} />
    </TooltipButton>
  )

  return (
    <TooltipProvider>
      <nav
        aria-label="Seções"
        // Padding de 12px, igual ao do header (a largura acompanha: ícone de 36px + 2 × 12px).
        className="flex w-15 shrink-0 flex-col items-center gap-3 bg-(--theme-bg) p-3 print:hidden"
      >
        {/* Logo: abre a agenda. */}
        <button
          type="button"
          aria-label="Ir para a agenda"
          onClick={onOpenAgenda}
          className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg outline-none hover:opacity-85 focus-visible:ring-2 focus-visible:ring-(--theme-icon) focus-visible:ring-offset-2"
        >
          <Logo className="size-8" />
        </button>
        {/*
          Os ícones, todos no mesmo estilo (o aberto, com fundo branco): a agenda, os profissionais (a lista e a grade do
          cronograma) e as configurações.
        */}
        {iconButton({ label: 'Agenda', active: section === 'agenda', onClick: onOpenAgenda, Icon: CalendarDays })}
        {iconButton({ label: 'Profissionais', active: section === 'schedules', onClick: onOpenSchedules, Icon: Users })}
        {iconButton({ label: 'Configurações', active: section === 'settings', onClick: onOpenSettings, Icon: Settings })}
        {/* No fim da barra: a conta. */}
        {account && <div className="mt-auto">{account}</div>}
      </nav>
    </TooltipProvider>
  )
}
