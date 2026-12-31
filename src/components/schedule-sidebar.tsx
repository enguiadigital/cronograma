import { Menu } from '@base-ui/react/menu'
import { CalendarDays, LayoutGrid, MoreHorizontal, Plus, Settings } from 'lucide-react'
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
  /** Cria um cronograma novo (vazio) e abre a página dele. */
  onCreate: () => void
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
}

/**
 * Barra lateral só com ícones: no topo, o logo (abre a agenda) e os ícones da agenda, dos profissionais e das
 * configurações; depois, uma bolinha por profissional (nome no tooltip) e o botão para criar um novo.
 *
 * Clique numa bolinha troca de cronograma; clicar de novo na bolinha do cronograma aberto (ou clicar
 * com o botão direito em qualquer uma) abre o menu de ações daquele cronograma. Arrastar uma bolinha
 * (clique e arraste na vertical) muda a ordem dos cronogramas, animada com o `Reorder` do Motion.
 */
export function ScheduleSidebar({
  schedules,
  selectedId,
  onSelect,
  onCreate,
  scheduleActions,
  menuFinalFocus,
  onReorder,
  section,
  onOpenAgenda,
  onOpenSchedules,
  onOpenSettings,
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
        {/* As seções: a agenda, os profissionais (a lista e a grade do cronograma) e as configurações, com a aberta marcada. */}
        {(
          [
            { label: 'Agenda', active: section === 'agenda', onClick: onOpenAgenda, Icon: CalendarDays },
            { label: 'Profissionais', active: section === 'schedules', onClick: onOpenSchedules, Icon: LayoutGrid },
            { label: 'Configurações', active: section === 'settings', onClick: onOpenSettings, Icon: Settings },
          ] as const
        ).map(({ label, active, onClick, Icon }) => (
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
        ))}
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
        <TooltipButton
          content="Novo profissional"
          aria-label="Novo profissional"
          onClick={onCreate}
          className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full border border-dashed border-(--theme-border-strong) text-(--theme-text-500) outline-none hover:border-(--theme-icon)/60 hover:bg-white hover:text-(--theme-icon) focus-visible:ring-2 focus-visible:ring-(--theme-icon)"
        >
          <Plus size={16} />
        </TooltipButton>
      </nav>
    </TooltipProvider>
  )
}
