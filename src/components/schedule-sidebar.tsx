import { Menu } from '@base-ui/react/menu'
import { CalendarDays, CalendarPlus, Plus, Settings, UserPlus, Users } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { cn } from '../lib/misc'
import { ActionMenu } from './action-menu'
import { Logo } from './logo'
import { TooltipButton, TooltipProvider } from './tooltip'

type Props = {
  /** Seção aberta, com o ícone marcado: a agenda, os profissionais (a lista ou o cronograma de um deles) ou as configurações. */
  section: 'agenda' | 'schedules' | 'settings'
  onOpenAgenda: () => void
  /** Ícone dos profissionais: abre a lista. */
  onOpenSchedules: () => void
  /** Engrenagem: abre a página Configurações. */
  onOpenSettings: () => void
  /** Menu do +: "Novo agendamento" (o popover do agendamento avulso, ao lado do +). */
  onNewAppointment: () => void
  /** Menu do +: "Novo profissional" (o modal). */
  onNewSchedule: () => void
  /** O popover do agendamento avulso novo está aberto (o + fica marcado). */
  newAppointmentOpen: boolean
}

/**
 * Barra lateral só com ícones: no topo, o logo (abre a agenda) e os ícones da agenda, dos profissionais e do + (menu:
 * novo agendamento ou novo profissional) e, logo depois dele, a engrenagem das configurações. As bolinhas dos profissionais ficam
 * na tela do cronograma (ScheduleSwitcher), à esquerda da grade.
 */
export function ScheduleSidebar({
  section,
  onOpenAgenda,
  onOpenSchedules,
  onOpenSettings,
  onNewAppointment,
  onNewSchedule,
  newAppointmentOpen,
}: Props) {
  /** Menu do + aberto. */
  const [createOpen, setCreateOpen] = useState(false)

  /** Um ícone da barra (seção ou o +), todos no mesmo estilo; `popup`: o + (gatilho do menu), em vez de uma seção. */
  const iconButton = ({
    label,
    active,
    onClick,
    Icon,
    popup = false,
  }: {
    label: string
    active: boolean
    onClick?: () => void
    Icon: LucideIcon
    popup?: boolean
  }) => (
    <TooltipButton
      key={label}
      content={label}
      side="right"
      aria-label={label}
      {...(popup
        ? { render: <Menu.Trigger />, tooltipDisabled: active }
        : { 'aria-current': active ? ('page' as const) : undefined })}
      onClick={onClick}
      className={cn(
        'grid size-9 shrink-0 cursor-pointer place-items-center rounded-full outline-none hover:bg-white hover:text-(--theme-icon) focus-visible:ring-2 focus-visible:ring-(--theme-icon)',
        active ? 'bg-white text-(--theme-icon)' : 'text-(--theme-text-500)',
      )}
    >
      <Icon size={popup ? 20 : 18} />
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
          <Logo className="size-9" />
        </button>
        {/*
          Os ícones, todos no mesmo estilo (o aberto, com fundo branco): a agenda, os profissionais (a lista e a grade do
          cronograma) e o + (menu: novo agendamento — o popover do agendamento avulso, ao lado do + — ou novo
          profissional — o modal) e, logo depois, as configurações.
        */}
        {iconButton({ label: 'Agenda', active: section === 'agenda', onClick: onOpenAgenda, Icon: CalendarDays })}
        {iconButton({ label: 'Profissionais', active: section === 'schedules', onClick: onOpenSchedules, Icon: Users })}
        <ActionMenu
          open={createOpen}
          onOpenChange={setCreateOpen}
          items={[
            { label: 'Novo agendamento', icon: <CalendarPlus size={15} />, onSelect: onNewAppointment },
            { label: 'Novo profissional', icon: <UserPlus size={15} />, onSelect: onNewSchedule },
          ]}
        >
          {iconButton({ label: 'Criar', active: createOpen || newAppointmentOpen, Icon: Plus, popup: true })}
        </ActionMenu>
        {/* Depois do +: as configurações. */}
        {iconButton({
          label: 'Configurações',
          active: section === 'settings',
          onClick: onOpenSettings,
          Icon: Settings,
        })}
      </nav>
    </TooltipProvider>
  )
}
