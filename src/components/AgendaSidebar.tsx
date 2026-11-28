import { Menu } from '@base-ui/react/menu'
import { MoreHorizontal, Plus, Settings } from 'lucide-react'
import { Reorder } from 'motion/react'
import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { cn } from '../lib/misc'
import type { Agenda } from '../types'
import { ActionMenu } from './ActionMenu'
import type { MenuEntry } from './ActionMenu'
import { TooltipButton, TooltipProvider } from './Tooltip'

type Props = {
  /** Seletor de cronograma, no topo da barra. */
  scheduleSwitcher: ReactNode
  agendas: Agenda[]
  selectedId: string | null
  onSelect: (id: string) => void
  /** Cria uma agenda nova (vazia) e abre a página dela. */
  onCreate: () => void
  /** Ações de uma agenda (renomear, duplicar, imprimir, excluir), abertas pela bolinha dela. */
  agendaActions: (agenda: Agenda) => MenuEntry[]
  /** Para onde vai o foco ao fechar o menu (ver ActionMenu): ex., não devolver à bolinha ao renomear. */
  menuFinalFocus?: () => boolean
  /** Nova ordem das agendas (ids), ao soltar uma bolinha arrastada. */
  onReorder: (ids: string[]) => void
  /** Abre as configurações (botão no fim da barra). */
  onOpenSettings: () => void
}

/** Iniciais do nome (até duas letras), para identificar a agenda na bolinha. */
function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  const letters = words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? '?').slice(0, 2)
  return letters.toLocaleUpperCase('pt-BR')
}

/**
 * Barra lateral só com ícones: cronograma no topo, uma bolinha por agenda (nome no tooltip),
 * o botão para criar uma agenda nova e, no fim da barra, o das configurações.
 *
 * Clique numa bolinha troca de agenda; clicar de novo na bolinha da agenda aberta (ou clicar
 * com o botão direito em qualquer uma) abre o menu de ações daquela agenda. Arrastar uma bolinha
 * (clique e arraste na vertical) muda a ordem das agendas, animada com o `Reorder` do Motion.
 */
export function AgendaSidebar({
  agendas,
  selectedId,
  onSelect,
  onCreate,
  agendaActions,
  menuFinalFocus,
  onReorder,
  onOpenSettings,
  scheduleSwitcher,
}: Props) {
  /** Agenda cujo menu de ações está aberto. */
  const [menuId, setMenuId] = useState<string | null>(null)
  /**
   * Ordem durante o arraste (só local; ao soltar vira um único passo de desfazer). Fora do arraste, a dos dados.
   * O ref acompanha o estado para o `onDragEnd` ler a ordem mais recente.
   */
  const [dragOrder, setDragOrder] = useState<Agenda[] | null>(null)
  const dragOrderRef = useRef<Agenda[] | null>(null)
  /** Um arraste acabou de terminar: o clique que vem junto ao soltar não troca de agenda nem abre o menu. */
  const justDraggedRef = useRef(false)
  const list = dragOrder ?? agendas

  return (
    <TooltipProvider>
      <nav
        aria-label="Agendas"
        // Padding de 12px, igual ao do header (a largura acompanha: ícone de 36px + 2 × 12px).
        className="flex w-15 shrink-0 flex-col items-center gap-3 bg-(--theme-bg) p-3 print:hidden"
      >
        {scheduleSwitcher}
        <Reorder.Group
          as="ul"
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
          {list.map((agenda) => {
            const active = agenda.id === selectedId
            const menuOpen = menuId === agenda.id
            return (
              <Reorder.Item
                as="li"
                key={agenda.id}
                value={agenda}
                onDragStart={() => {
                  justDraggedRef.current = true
                  setMenuId(null)
                }}
                onDragEnd={() => {
                  const next = dragOrderRef.current
                  dragOrderRef.current = null
                  setDragOrder(null)
                  if (next && next.some((x, i) => x.id !== agendas[i]?.id)) onReorder(next.map((x) => x.id))
                }}
                // Durante o arraste a bolinha "levanta" um pouco.
                whileDrag={{ scale: 1.12, zIndex: 10 }}
                transition={{ type: 'spring', stiffness: 600, damping: 40 }}
                className="relative"
              >
                <ActionMenu
                  open={menuOpen}
                  heading={agenda.name}
                  items={agendaActions(agenda)}
                  finalFocus={menuFinalFocus}
                  onOpenChange={(open, details) => {
                    // O toque na bolinha é tratado no clique (abaixo): o Menu reagiria já ao apertar o botão do
                    // mouse, antes de saber se é um clique ou o início de um arraste.
                    if (open && details.reason === 'trigger-press') return
                    setMenuId(open ? agenda.id : null)
                  }}
                >
                  <TooltipButton
                    render={<Menu.Trigger />}
                    content={agenda.name}
                    aria-label={agenda.name}
                    aria-current={active ? 'page' : undefined}
                    tooltipDisabled={menuOpen}
                    onClick={() => {
                      // O clique que vem junto ao soltar um arraste não faz nada.
                      if (justDraggedRef.current) return
                      // Outra agenda: só troca. A aberta: abre (ou fecha) o menu de ações.
                      if (!active) onSelect(agenda.id)
                      else setMenuId(menuOpen ? null : agenda.id)
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault()
                      setMenuId(agenda.id)
                    }}
                    className={cn(
                      // Bolinhas no tema do cronograma: aro no tom 300 (hover/foco no 700 do ícone) e, na agenda aberta, aro do ícone.
                      'group grid size-8 cursor-pointer place-items-center rounded-full bg-white text-[11px] font-semibold text-(--theme-text-700) ring-1 ring-(--theme-border-strong) transition outline-none hover:ring-(--theme-icon)/60 focus-visible:ring-2 focus-visible:ring-(--theme-icon)',
                      active &&
                        'text-(--theme-text-900) ring-2 ring-(--theme-icon) ring-offset-2 ring-offset-(--theme-bg) hover:ring-(--theme-icon)',
                    )}
                  >
                    {/* Com o menu aberto ou no hover da bolinha da agenda aberta, as iniciais dão lugar ao ⋯. */}
                    <span aria-hidden className="grid place-items-center">
                      <span
                        className={cn(
                          'col-start-1 row-start-1',
                          menuOpen ? 'invisible' : active && 'group-hover:invisible',
                        )}
                      >
                        {initials(agenda.name)}
                      </span>
                      <MoreHorizontal
                        size={16}
                        className={cn(
                          'col-start-1 row-start-1',
                          menuOpen ? 'visible' : cn('invisible', active && 'group-hover:visible'),
                        )}
                      />
                    </span>
                  </TooltipButton>
                </ActionMenu>
              </Reorder.Item>
            )
          })}
        </Reorder.Group>
        <TooltipButton
          content="Nova agenda"
          aria-label="Nova agenda"
          onClick={onCreate}
          className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full border border-dashed border-(--theme-border-strong) text-(--theme-text-500) outline-none hover:border-(--theme-icon)/60 hover:bg-white hover:text-(--theme-icon) focus-visible:ring-2 focus-visible:ring-(--theme-icon)"
        >
          <Plus size={16} />
        </TooltipButton>
        {/* Configurações: sempre no fim da barra. */}
        <TooltipButton
          content="Configurações"
          aria-label="Configurações"
          onClick={onOpenSettings}
          className="mt-auto grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-(--theme-text-500) outline-none hover:bg-white hover:text-(--theme-icon) focus-visible:ring-2 focus-visible:ring-(--theme-icon)"
        >
          <Settings size={18} />
        </TooltipButton>
      </nav>
    </TooltipProvider>
  )
}
