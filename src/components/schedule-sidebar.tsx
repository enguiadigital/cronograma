import { Menu } from '@base-ui/react/menu'
import { CalendarDays, CalendarPlus, MoreHorizontal, Plus, Settings, UserPlus, Users } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Reorder } from 'motion/react'
import { useRef, useState } from 'react'
import { cn, initials } from '../lib/misc'
import type { Schedule } from '../types'
import { ActionMenu } from './action-menu'
import { Logo } from './logo'
import { ShareBadge } from './share-badge'
import type { MenuEntry } from './action-menu'
import { TooltipButton, TooltipProvider } from './tooltip'

type Props = {
  schedules: Schedule[]
  selectedId: string | null
  onSelect: (id: string) => void
  /** Ações de um cronograma (renomear, duplicar, imprimir, excluir), abertas pela bolinha dele. */
  scheduleActions: (schedule: Schedule) => MenuEntry[]
  /** Para onde vai o foco ao fechar o menu (ver ActionMenu): ex., não devolver à bolinha ao renomear. */
  menuFinalFocus?: () => boolean
  /** Nova ordem dos cronogramas (ids), ao soltar uma bolinha arrastada. */
  onReorder: (ids: string[]) => void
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
 * novo agendamento ou novo profissional); depois, uma bolinha por profissional (nome no tooltip); no fim, a engrenagem das configurações.
 *
 * Clique numa bolinha troca de cronograma; clicar de novo na bolinha do cronograma aberto (ou clicar
 * com o botão direito em qualquer uma) abre o menu de ações daquele cronograma. Arrastar uma bolinha
 * (clique e arraste na vertical) muda a ordem dos cronogramas, animada com o `Reorder` do Motion.
 */
export function ScheduleSidebar({
  schedules,
  selectedId,
  onSelect,
  scheduleActions,
  menuFinalFocus,
  onReorder,
  section,
  onOpenAgenda,
  onOpenSchedules,
  onOpenSettings,
  onNewAppointment,
  onNewSchedule,
  newAppointmentOpen,
}: Props) {
  /** Cronograma cujo menu de ações está aberto. */
  const [menuId, setMenuId] = useState<string | null>(null)
  /**
   * Ordem durante o arraste (só local; ao soltar vira um único passo de desfazer). Fora do arraste, a dos dados.
   * O ref acompanha o estado para o `onDragEnd` ler a ordem mais recente.
   */
  const [dragOrder, setDragOrder] = useState<Schedule[] | null>(null)
  const dragOrderRef = useRef<Schedule[] | null>(null)
  /** Um arraste acabou de terminar: o clique que vem junto ao soltar não troca de cronograma nem abre o menu. */
  const justDraggedRef = useRef(false)
  /** Menu da bolinha aberto no momento em que ela foi apertada (null = clique pelo teclado). */
  const wasOpenRef = useRef<boolean | null>(null)
  const list = dragOrder ?? schedules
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
          profissional — o modal). As configurações ficam no fim da barra.
        */}
        {iconButton({ label: 'Agenda', active: section === 'agenda', onClick: onOpenAgenda, Icon: CalendarDays })}
        {iconButton({
          label: 'Profissionais',
          active: section === 'schedules',
          onClick: onOpenSchedules,
          Icon: Users,
        })}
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
        <div aria-hidden className="h-px w-6 shrink-0 bg-(--theme-border-strong)" />
        <Reorder.Group
          as="ul"
          aria-label="Profissionais"
          axis="y"
          values={list}
          onReorder={(next) => {
            dragOrderRef.current = next
            setDragOrder(next)
          }}
          layoutScroll
          // Um novo toque libera os cliques (o do fim do arraste já passou).
          onPointerDownCapture={() => (justDraggedRef.current = false)}
          className="-mx-3 -my-1 flex min-h-0 flex-col items-center gap-3 overflow-y-auto px-3 py-1"
        >
          {list.map((schedule) => {
            const active = schedule.id === selectedId
            const menuOpen = menuId === schedule.id
            return (
              <Reorder.Item
                as="li"
                key={schedule.id}
                value={schedule}
                onDragStart={() => {
                  justDraggedRef.current = true
                  setMenuId(null)
                }}
                onDragEnd={() => {
                  const next = dragOrderRef.current
                  dragOrderRef.current = null
                  setDragOrder(null)
                  if (next && next.some((x, i) => x.id !== schedules[i]?.id)) onReorder(next.map((x) => x.id))
                }}
                // Durante o arraste a bolinha "levanta" um pouco.
                whileDrag={{ scale: 1.12, zIndex: 10 }}
                transition={{ type: 'spring', stiffness: 600, damping: 40 }}
                className="relative"
              >
                <ActionMenu
                  open={menuOpen}
                  heading={schedule.name}
                  items={scheduleActions(schedule)}
                  finalFocus={menuFinalFocus}
                  onOpenChange={(open, details) => {
                    // O toque na bolinha (abrir e fechar) é tratado no clique (abaixo): o Menu reagiria já ao apertar
                    // o botão do mouse, antes de saber se é um clique ou o início de um arraste.
                    if (details.reason === 'trigger-press') return
                    setMenuId(open ? schedule.id : null)
                  }}
                >
                  <TooltipButton
                    render={<Menu.Trigger />}
                    content={schedule.name}
                    aria-label={schedule.shareId ? `${schedule.name} (compartilhado por link)` : schedule.name}
                    aria-current={active ? 'page' : undefined}
                    tooltipDisabled={menuOpen}
                    // Se o menu já estava aberto ao apertar: o clique fecha (o Menu pode fechá-lo sozinho antes do
                    // clique, que então o abriria de novo).
                    onPointerDown={() => (wasOpenRef.current = menuOpen)}
                    onClick={() => {
                      // O clique que vem junto ao soltar um arraste não faz nada.
                      if (justDraggedRef.current) return
                      const wasOpen = wasOpenRef.current ?? menuOpen
                      wasOpenRef.current = null
                      // Menu aberto: fecha. Outro cronograma: só troca. O aberto: abre o menu de ações.
                      if (wasOpen) setMenuId(null)
                      else if (!active) onSelect(schedule.id)
                      else setMenuId(schedule.id)
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault()
                      setMenuId(schedule.id)
                    }}
                    className={cn(
                      // Bolinhas: fundo branco, aro cinza (hover/foco na cor do ícone) e, no
                      // cronograma aberto, aro na cor do ícone.
                      'group relative grid size-8 cursor-pointer place-items-center rounded-full bg-white text-[11px] font-semibold text-(--theme-text-700) ring-1 ring-(--theme-border-strong) transition outline-none hover:ring-(--theme-icon)/60 focus-visible:ring-2 focus-visible:ring-(--theme-icon)',
                      active &&
                        'text-(--theme-text-900) ring-2 ring-(--theme-icon) ring-offset-2 ring-offset-(--theme-bg) hover:ring-(--theme-icon)',
                    )}
                  >
                    {/* Com o menu aberto ou no hover da bolinha do cronograma aberto, as iniciais dão lugar ao ⋯. */}
                    <span aria-hidden className="grid place-items-center">
                      <span
                        className={cn(
                          'col-start-1 row-start-1',
                          menuOpen ? 'invisible' : active && 'group-hover:invisible',
                        )}
                      >
                        {initials(schedule.name)}
                      </span>
                      <MoreHorizontal
                        size={16}
                        className={cn(
                          'col-start-1 row-start-1',
                          menuOpen ? 'visible' : cn('invisible', active && 'group-hover:visible'),
                        )}
                      />
                    </span>
                    {/* Compartilhado por link: a bolinha pequena com o ícone de link. */}
                    {schedule.shareId && <ShareBadge />}
                  </TooltipButton>
                </ActionMenu>
              </Reorder.Item>
            )
          })}
        </Reorder.Group>
        {/* No fim da barra: as configurações. */}
        <div className="mt-auto">
          {iconButton({
            label: 'Configurações',
            active: section === 'settings',
            onClick: onOpenSettings,
            Icon: Settings,
          })}
        </div>
      </nav>
    </TooltipProvider>
  )
}
