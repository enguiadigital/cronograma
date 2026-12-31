import { Menu } from '@base-ui/react/menu'
import { MoreHorizontal, Plus } from 'lucide-react'
import { Reorder } from 'motion/react'
import { useRef, useState } from 'react'
import { cn, initials } from '../lib/misc'
import type { Schedule } from '../types'
import { ActionMenu } from './action-menu'
import type { MenuEntry } from './action-menu'
import { ShareBadge } from './share-badge'
import { TooltipButton, TooltipProvider } from './tooltip'

type Props = {
  schedules: Schedule[]
  /** O profissional aberto (a bolinha dele fica marcada). */
  selectedId: string | null
  onSelect: (id: string) => void
  /** Ações de um cronograma (renomear, duplicar, imprimir, excluir), abertas pela bolinha dele. */
  scheduleActions: (schedule: Schedule) => MenuEntry[]
  /** Para onde vai o foco ao fechar o menu (ver ActionMenu): ex., não devolver à bolinha ao renomear. */
  menuFinalFocus?: () => boolean
  /** Nova ordem dos cronogramas (ids), ao soltar uma bolinha arrastada. */
  onReorder: (ids: string[]) => void
  /** Novo profissional (a bolinha tracejada com +, embaixo das outras). */
  onCreate: () => void
}

/**
 * Acesso rápido aos profissionais, na tela do cronograma (no computador): uma coluna de bolinhas dentro do card da
 * grade, à esquerda,
 * uma por profissional (as iniciais; o nome no tooltip), com a do aberto marcada.
 *
 * Clique numa bolinha troca de cronograma; clicar de novo na bolinha do cronograma aberto (ou clicar
 * com o botão direito em qualquer uma) abre o menu de ações daquele cronograma. Arrastar uma bolinha
 * (clique e arraste na vertical) muda a ordem dos cronogramas, animada com o `Reorder` do Motion.
 */
export function ScheduleSwitcher({
  schedules,
  selectedId,
  onSelect,
  scheduleActions,
  menuFinalFocus,
  onReorder,
  onCreate,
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
      {/*
        Dentro do card da grade, à esquerda: uma coluna separada da grade por uma linha, que não rola com ela. As
        bolinhas têm o tamanho e a posição das da lista de Profissionais (32px, a 12px da borda esquerda e a 14px do
        topo), para não pularem ao abrir um profissional.
      */}
      <nav
        aria-label="Trocar de profissional"
        className="flex w-14 shrink-0 flex-col items-center border-r border-(--theme-border-strong) print:hidden"
      >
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
          className="flex min-h-0 w-full flex-col items-center gap-3 overflow-y-auto py-3.5"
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
                      'group relative grid size-8 shrink-0 cursor-pointer place-items-center rounded-full bg-white text-[11px] font-semibold text-(--theme-text-700) ring-1 ring-(--theme-border-strong) transition outline-none hover:ring-(--theme-icon)/60 focus-visible:ring-2 focus-visible:ring-(--theme-icon)',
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
          {/* Novo profissional: bolinha tracejada com +, como a da lista de Profissionais. */}
          <li>
            <TooltipButton
              onClick={onCreate}
              content="Novo profissional"
              aria-label="Novo profissional"
              className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full border border-dashed border-(--theme-border-strong) text-(--theme-text-500) transition outline-none hover:border-(--theme-icon) hover:text-(--theme-icon) focus-visible:ring-2 focus-visible:ring-(--theme-icon)"
            >
              <Plus size={14} />
            </TooltipButton>
          </li>
        </Reorder.Group>
      </nav>
    </TooltipProvider>
  )
}
