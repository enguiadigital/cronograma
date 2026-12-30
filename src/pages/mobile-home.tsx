import { Menu } from '@base-ui/react/menu'
import { GripVertical, MoreHorizontal, Plus } from 'lucide-react'
import { Reorder, useDragControls } from 'motion/react'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { cn, initials } from '../lib/misc'
import { ShareBadge } from '../components/share-badge'
import { formatDuration } from '../lib/time'
import type { Activity, Schedule } from '../types'
import { ActionMenu } from '../components/action-menu'
import type { MenuEntry } from '../components/action-menu'
import { TooltipButton } from '../components/tooltip'
import { PageHeader } from '../components/page-header'

type Props = {
  schedules: Schedule[]
  /** Atividades do cenário principal de cada cronograma (para mostrar quantas e quantas horas cada um tem). */
  activities: Activity[]
  /** Cronograma aberto por último (destacado na lista). */
  selectedId: string | null
  /** Abre a página do cronograma. */
  onOpen: (id: string) => void
  /** Cria um cronograma novo e abre a página dele. */
  onCreate: () => void
  /** Ações de um cronograma (renomear, duplicar, imprimir, excluir), no botão ⋯ de cada linha. */
  scheduleActions: (schedule: Schedule) => MenuEntry[]
  /** Nova ordem dos cronogramas (ids), ao concluir a organização. */
  onReorder: (ids: string[]) => void
  /** Logo do app, no canto superior esquerdo, antes do título. */
  headerStart: ReactNode
}

/**
 * Aba "Cronogramas" no celular (no lugar da barra lateral): a lista dos cronogramas. Tocar num cronograma abre a página
 * dele (com um botão para voltar para cá).
 */
export function MobileHome({
  schedules,
  activities,
  selectedId,
  onOpen,
  onCreate,
  scheduleActions,
  onReorder,
  headerStart,
}: Props) {
  /** Cronograma com o menu ⋯ aberto. */
  const [menuId, setMenuId] = useState<string | null>(null)
  /**
   * Modo "Organizar": a lista vira arrastável (pela alça à direita) e a nova ordem fica só aqui até "Concluir",
   * que salva tudo num único passo de desfazer.
   */
  const [order, setOrder] = useState<Schedule[] | null>(null)
  const organizing = order !== null
  const finishOrganizing = () => {
    if (order && order.some((a, i) => a.id !== schedules[i]?.id)) onReorder(order.map((a) => a.id))
    setOrder(null)
  }

  const stats = (id: string) => {
    const own = activities.filter((a) => a.scheduleId === id)
    const minutes = own.reduce((sum, a) => sum + a.endMinutes - a.startMinutes, 0)
    if (own.length === 0) return 'Nenhuma atividade'
    return `${own.length} ${own.length === 1 ? 'atividade' : 'atividades'} · ${formatDuration(minutes)}`
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-(--theme-bg) print:hidden">
      <PageHeader
        title="Profissionais"
        start={headerStart}
        end={
          schedules.length > 1 && (
            <button
              type="button"
              onClick={() => (organizing ? finishOrganizing() : setOrder(schedules))}
              className="-mr-1 rounded-lg px-2 py-1.5 text-sm font-medium text-(--theme-accent) outline-none active:bg-white focus-visible:ring-2 focus-visible:ring-(--theme-accent)"
            >
              {organizing ? 'Concluir' : 'Organizar'}
            </button>
          )
        }
      />
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <main className="flex flex-col gap-3 px-3 pb-6">
          {organizing ? (
            // Organizando: arraste pela alça (≡) para mudar a ordem.
            <Reorder.Group
              as="ul"
              axis="y"
              values={order}
              onReorder={setOrder}
              aria-label="Organizar profissionais"
              className={listClass}
            >
              {order.map((schedule) => (
                <OrganizeRow key={schedule.id} schedule={schedule} />
              ))}
            </Reorder.Group>
          ) : (
            <ul className={listClass}>
              {schedules.map((schedule) => (
                <li
                  key={schedule.id}
                  className="flex items-center border-b border-(--theme-border-soft) last:border-b-0"
                >
                  <button
                    type="button"
                    onClick={() => onOpen(schedule.id)}
                    className="flex min-w-0 flex-1 items-center gap-3 py-3 pl-3 text-left outline-none active:bg-slate-50 focus-visible:bg-slate-50"
                  >
                    <span
                      aria-hidden
                      className={cn(
                        'relative grid size-9 shrink-0 place-items-center rounded-full bg-white text-xs font-semibold text-(--theme-text-700) ring-1 ring-(--theme-border-strong)',
                        schedule.id === selectedId && 'ring-2 ring-(--theme-accent)',
                      )}
                    >
                      {initials(schedule.name)}
                      {/* Compartilhado por link: a bolinha pequena com o ícone de link. */}
                      {schedule.shareId && <ShareBadge ringClass="ring-white" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-(--theme-text-900)">
                        {schedule.name}
                      </span>
                      <span className="block truncate text-xs text-(--theme-text-500)">{stats(schedule.id)}</span>
                    </span>
                  </button>
                  <ActionMenu
                    open={menuId === schedule.id}
                    onOpenChange={(open) => setMenuId(open ? schedule.id : null)}
                    heading={schedule.name}
                    items={scheduleActions(schedule)}
                    placement="below"
                  >
                    <TooltipButton
                      render={<Menu.Trigger />}
                      content="Opções"
                      side="left"
                      tooltipDisabled={menuId === schedule.id}
                      className="mx-1 grid size-10 shrink-0 place-items-center rounded-full text-(--theme-text-500) outline-none active:bg-slate-100 focus-visible:ring-2 focus-visible:ring-(--theme-accent) data-popup-open:bg-slate-100"
                      aria-label={`Opções de ${schedule.name}`}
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
                  Novo profissional
                </button>
              </li>
            </ul>
          )}
        </main>
      </div>
    </div>
  )
}

const listClass =
  'theme-neutral overflow-hidden rounded-xl bg-white shadow-[0_1px_3px_0_rgb(15_23_42/0.06),0_1px_2px_-1px_rgb(15_23_42/0.04)]'

/** Linha no modo "Organizar": só arrasta pela alça (o resto da linha deixa a página rolar no toque). */
function OrganizeRow({ schedule }: { schedule: Schedule }) {
  const controls = useDragControls()
  return (
    <Reorder.Item
      as="li"
      value={schedule}
      dragListener={false}
      dragControls={controls}
      whileDrag={{ scale: 1.02, boxShadow: '0 8px 20px -6px rgb(15 23 42 / 0.25)', zIndex: 10 }}
      transition={{ type: 'spring', stiffness: 600, damping: 40 }}
      className="relative flex items-center gap-3 border-b border-(--theme-border-soft) bg-white py-3 pl-3 last:border-b-0"
    >
      <span
        aria-hidden
        className="relative grid size-9 shrink-0 place-items-center rounded-full bg-white text-xs font-semibold text-(--theme-text-700) ring-1 ring-(--theme-border-strong)"
      >
        {initials(schedule.name)}
        {schedule.shareId && <ShareBadge ringClass="ring-white" />}
      </span>
      <span className="min-w-0 flex-1 truncate text-sm font-medium text-(--theme-text-900)">{schedule.name}</span>
      <span
        onPointerDown={(e) => controls.start(e)}
        className="mx-1 grid size-10 shrink-0 cursor-grab touch-none place-items-center rounded-full text-(--theme-text-500) active:cursor-grabbing"
        aria-label={`Arrastar ${schedule.name}`}
        role="img"
      >
        <GripVertical size={18} />
      </span>
    </Reorder.Item>
  )
}
