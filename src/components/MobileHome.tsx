import { Menu } from '@base-ui/react/menu'
import { GripVertical, MoreHorizontal, Plus, Settings } from 'lucide-react'
import { Reorder, useDragControls } from 'motion/react'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { cn } from '../lib/misc'
import { formatDuration } from '../lib/time'
import type { Activity, Agenda } from '../types'
import { ActionMenu } from './ActionMenu'
import type { MenuEntry } from './ActionMenu'
import { TooltipButton } from './Tooltip'

type Props = {
  /** Seletor de cronograma (o mesmo do topo da barra lateral). */
  scheduleSwitcher: ReactNode
  scheduleName: string
  agendas: Agenda[]
  /** Atividades do cronograma (para mostrar quantas e quantas horas cada agenda tem). */
  activities: Activity[]
  /** Agenda aberta por último (destacada na lista). */
  selectedId: string | null
  /** Abre a página da agenda. */
  onOpen: (id: string) => void
  /** Cria uma agenda nova e abre a página dela. */
  onCreate: () => void
  /** Ações de uma agenda (renomear, duplicar, imprimir, excluir), no botão ⋯ de cada linha. */
  agendaActions: (agenda: Agenda) => MenuEntry[]
  /** Abre as configurações do cronograma (drawer), pela engrenagem do topo. */
  onOpenSettings: () => void
  /** Nova ordem das agendas (ids), ao concluir a organização. */
  onReorder: (ids: string[]) => void
}

/** Iniciais do nome (até duas letras), como nas bolinhas da barra lateral. */
function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  const letters = words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? '?').slice(0, 2)
  return letters.toLocaleUpperCase('pt-BR')
}

/**
 * Página inicial no celular (no lugar da barra lateral): cronograma, configurações e a lista das
 * agendas. Tocar numa agenda abre a página dela (com um botão para voltar para cá).
 */
export function MobileHome({
  scheduleSwitcher,
  scheduleName,
  agendas,
  activities,
  selectedId,
  onOpen,
  onCreate,
  agendaActions,
  onOpenSettings,
  onReorder,
}: Props) {
  /** Agenda com o menu ⋯ aberto. */
  const [menuId, setMenuId] = useState<string | null>(null)
  /**
   * Modo "Organizar": a lista vira arrastável (pela alça à direita) e a nova ordem fica só aqui até "Concluir",
   * que salva tudo num único passo de desfazer.
   */
  const [order, setOrder] = useState<Agenda[] | null>(null)
  const organizing = order !== null
  const finishOrganizing = () => {
    if (order && order.some((a, i) => a.id !== agendas[i]?.id)) onReorder(order.map((a) => a.id))
    setOrder(null)
  }

  const stats = (id: string) => {
    const own = activities.filter((a) => a.agendaId === id)
    const minutes = own.reduce((sum, a) => sum + a.endMinutes - a.startMinutes, 0)
    if (own.length === 0) return 'Nenhuma atividade'
    return `${own.length} ${own.length === 1 ? 'atividade' : 'atividades'} · ${formatDuration(minutes)}`
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain bg-(--theme-bg) print:hidden">
      {/* Topo: cronograma (toque abre o menu de cronogramas) e a engrenagem, que abre as configurações */}
      <header className="flex items-center gap-3 p-3">
        {scheduleSwitcher}
        <span className="min-w-0 flex-1 truncate text-base font-semibold text-(--theme-text-900)">{scheduleName}</span>
        <TooltipButton
          onClick={onOpenSettings}
          content="Configurações"
          side="bottom"
          className="grid size-9 shrink-0 place-items-center rounded-full text-(--theme-text-500) outline-none hover:bg-white hover:text-(--theme-icon) focus-visible:ring-2 focus-visible:ring-(--theme-icon)"
          aria-label="Configurações"
        >
          <Settings size={20} />
        </TooltipButton>
      </header>

      <main className="flex flex-col gap-3 px-3 pt-2 pb-6">
        <div className="flex items-center justify-between gap-2 px-1">
          <h1 className="text-sm font-semibold text-(--theme-text-600)">Agendas</h1>
          {agendas.length > 1 && (
            <button
              type="button"
              onClick={() => (organizing ? finishOrganizing() : setOrder(agendas))}
              className="-my-1 rounded-lg px-2 py-1 text-sm font-medium text-(--theme-accent) outline-none active:bg-white focus-visible:ring-2 focus-visible:ring-(--theme-accent)"
            >
              {organizing ? 'Concluir' : 'Organizar'}
            </button>
          )}
        </div>
        {organizing ? (
          // Organizando: arraste pela alça (≡) para mudar a ordem.
          <Reorder.Group
            as="ul"
            axis="y"
            values={order}
            onReorder={setOrder}
            aria-label="Organizar agendas"
            className={listClass}
          >
            {order.map((agenda) => (
              <OrganizeRow key={agenda.id} agenda={agenda} />
            ))}
          </Reorder.Group>
        ) : (
          <ul className={listClass}>
            {agendas.map((agenda) => (
              <li key={agenda.id} className="flex items-center border-b border-(--theme-border-soft) last:border-b-0">
                <button
                  type="button"
                  onClick={() => onOpen(agenda.id)}
                  className="flex min-w-0 flex-1 items-center gap-3 py-3 pl-3 text-left outline-none active:bg-slate-50 focus-visible:bg-slate-50"
                >
                  <span
                    aria-hidden
                    className={cn(
                      'grid size-9 shrink-0 place-items-center rounded-full bg-white text-xs font-semibold text-(--theme-text-700) ring-1 ring-(--theme-border-strong)',
                      agenda.id === selectedId && 'ring-2 ring-(--theme-accent)',
                    )}
                  >
                    {initials(agenda.name)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-(--theme-text-900)">{agenda.name}</span>
                    <span className="block truncate text-xs text-(--theme-text-500)">{stats(agenda.id)}</span>
                  </span>
                </button>
                <ActionMenu
                  open={menuId === agenda.id}
                  onOpenChange={(open) => setMenuId(open ? agenda.id : null)}
                  heading={agenda.name}
                  items={agendaActions(agenda)}
                  placement="below"
                >
                  <TooltipButton
                    render={<Menu.Trigger />}
                    content="Opções"
                    side="left"
                    tooltipDisabled={menuId === agenda.id}
                    className="mx-1 grid size-10 shrink-0 place-items-center rounded-full text-(--theme-text-500) outline-none active:bg-slate-100 focus-visible:ring-2 focus-visible:ring-(--theme-accent) data-popup-open:bg-slate-100"
                    aria-label={`Opções de ${agenda.name}`}
                  >
                    <MoreHorizontal size={18} />
                  </TooltipButton>
                </ActionMenu>
              </li>
            ))}
            <li>
              <button
                type="button"
                onClick={onCreate}
                className="flex w-full items-center gap-3 p-3 text-left text-sm font-medium text-(--theme-accent) outline-none active:bg-slate-50 focus-visible:bg-slate-50"
              >
                <span className="grid size-9 place-items-center rounded-full border border-dashed border-current">
                  <Plus size={16} />
                </span>
                Nova agenda
              </button>
            </li>
          </ul>
        )}
      </main>
    </div>
  )
}

const listClass =
  'theme-neutral overflow-hidden rounded-xl bg-white shadow-[0_1px_3px_0_rgb(15_23_42/0.06),0_1px_2px_-1px_rgb(15_23_42/0.04)]'

/** Linha no modo "Organizar": só arrasta pela alça (o resto da linha deixa a página rolar no toque). */
function OrganizeRow({ agenda }: { agenda: Agenda }) {
  const controls = useDragControls()
  return (
    <Reorder.Item
      as="li"
      value={agenda}
      dragListener={false}
      dragControls={controls}
      whileDrag={{ scale: 1.02, boxShadow: '0 8px 20px -6px rgb(15 23 42 / 0.25)', zIndex: 10 }}
      transition={{ type: 'spring', stiffness: 600, damping: 40 }}
      className="relative flex items-center gap-3 border-b border-(--theme-border-soft) bg-white py-3 pl-3 last:border-b-0"
    >
      <span
        aria-hidden
        className="grid size-9 shrink-0 place-items-center rounded-full bg-white text-xs font-semibold text-(--theme-text-700) ring-1 ring-(--theme-border-strong)"
      >
        {initials(agenda.name)}
      </span>
      <span className="min-w-0 flex-1 truncate text-sm font-medium text-(--theme-text-900)">{agenda.name}</span>
      <span
        onPointerDown={(e) => controls.start(e)}
        className="mx-1 grid size-10 shrink-0 cursor-grab touch-none place-items-center rounded-full text-(--theme-text-500) active:cursor-grabbing"
        aria-label={`Arrastar ${agenda.name}`}
        role="img"
      >
        <GripVertical size={18} />
      </span>
    </Reorder.Item>
  )
}
