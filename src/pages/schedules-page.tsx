import { Menu } from '@base-ui/react/menu'
import { ArrowUpDown, Check, GripVertical, MoreHorizontal, Plus } from 'lucide-react'
import { Reorder, useDragControls } from 'motion/react'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { cn, initials } from '../lib/misc'
import { ShareBadge } from '../components/share-badge'
import type { Schedule } from '../types'
import { ActionMenu } from '../components/action-menu'
import type { MenuEntry } from '../components/action-menu'
import { TooltipButton } from '../components/tooltip'
import { PageHeader } from '../components/page-header'

type Props = {
  schedules: Schedule[]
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
  /** Logo do app, no canto superior esquerdo, antes do título (celular). */
  headerStart?: ReactNode
}

/**
 * "Profissionais" (`/schedules`): a lista dos profissionais. No celular é uma das abas; no desktop, o ícone da barra
 * lateral. Tocar num profissional abre o cronograma dele (no celular, com um botão para voltar para cá).
 */
export function SchedulesPage({
  schedules,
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

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-(--theme-bg) print:hidden">
      <PageHeader
        title="Profissionais"
        start={headerStart}
        end={
          schedules.length > 1 && (
            // Organizar (setas) muda a ordem; enquanto organiza, o ✓ conclui (com o fundo branco, como um botão ativo).
            <TooltipButton
              onClick={() => (organizing ? finishOrganizing() : setOrder(schedules))}
              content={organizing ? 'Concluir' : 'Organizar'}
              side="bottom"
              aria-label={organizing ? 'Concluir' : 'Organizar'}
              className={cn('btn-icon -mr-1', organizing && 'bg-white text-(--theme-icon)')}
            >
              {organizing ? <Check size={20} /> : <ArrowUpDown size={18} />}
            </TooltipButton>
          )
        }
      />
      {/* O card branco ocupa a altura toda, como o da agenda e o da grade; só a lista rola dentro dele. */}
      <div className={cardClass}>
        <main className={cn(schedules.length === 0 && 'flex min-h-full')}>
          {schedules.length === 0 ? (
            <EmptyState onCreate={onCreate} />
          ) : organizing ? (
            // Organizando: arraste pela alça (≡) para mudar a ordem.
            <Reorder.Group
              as="ul"
              axis="y"
              values={order}
              onReorder={setOrder}
              aria-label="Organizar profissionais"
              layoutScroll
            >
              {order.map((schedule) => (
                <OrganizeRow key={schedule.id} schedule={schedule} />
              ))}
            </Reorder.Group>
          ) : (
            <ul>
              {schedules.map((schedule) => (
                <li
                  key={schedule.id}
                  className="flex items-center border-b border-(--theme-border-soft) last:border-b-0"
                >
                  <button
                    type="button"
                    onClick={() => onOpen(schedule.id)}
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 py-3 pl-3 text-left outline-none hover:bg-slate-50 active:bg-slate-50 focus-visible:bg-slate-50"
                  >
                    <span
                      aria-hidden
                      className={cn(
                        'relative grid size-8 shrink-0 place-items-center rounded-full bg-white text-[11px] font-semibold text-(--theme-text-700) ring-1 ring-(--theme-border-strong)',
                        schedule.id === selectedId && 'ring-2 ring-(--theme-accent)',
                      )}
                    >
                      {initials(schedule.name)}
                      {/* Compartilhado por link: a bolinha pequena com o ícone de link. */}
                      {schedule.shareId && <ShareBadge ringClass="ring-white" />}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-(--theme-text-900)">
                      {schedule.name}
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
                      className="mx-1 grid size-10 shrink-0 cursor-pointer place-items-center rounded-full text-(--theme-text-500) outline-none hover:bg-slate-100 active:bg-slate-100 focus-visible:ring-2 focus-visible:ring-(--theme-accent) data-popup-open:bg-slate-100"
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
                  className="flex w-full cursor-pointer items-center gap-3 p-3 text-left text-sm font-medium text-(--theme-accent) outline-none hover:bg-slate-50 active:bg-slate-50 focus-visible:bg-slate-50"
                >
                  <span className="grid size-8 place-items-center rounded-full border border-dashed border-current">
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

/**
 * Nenhum profissional ainda: no meio do card, umas bolinhas de exemplo (como as da lista) e o convite para criar o
 * primeiro.
 */
function EmptyState({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="m-auto flex max-w-md flex-col items-center px-6 py-12 text-center">
      {/* Bolinhas de exemplo, sobrepostas: duas com iniciais e a tracejada do + (a do "Novo profissional"). */}
      <div aria-hidden className="flex items-center">
        <span className="grid size-12 place-items-center rounded-full bg-white text-sm font-semibold text-(--theme-text-500) ring-1 ring-(--theme-border-strong)">
          AN
        </span>
        <span className="-ml-3 grid size-14 place-items-center rounded-full bg-white text-base font-semibold text-(--theme-text-700) shadow-sm ring-2 ring-(--theme-icon) ring-offset-2 ring-offset-white">
          BL
        </span>
        <span className="-ml-3 grid size-12 place-items-center rounded-full border border-dashed border-(--theme-border-strong) bg-white text-(--theme-text-500)">
          <Plus size={18} />
        </span>
      </div>
      <h3 className="mt-6 text-lg font-semibold text-(--theme-text-900)">Nenhum profissional ainda</h3>
      <p className="mt-1.5 text-sm text-pretty text-(--theme-text-500)">
        Cadastre cada profissional com o cronograma da semana dele. Os horários livres aparecem na agenda, prontos para
        agendar.
      </p>
      <button type="button" onClick={onCreate} className="btn btn-primary mt-6">
        <Plus size={16} /> Novo profissional
      </button>
    </div>
  )
}

const cardClass =
  'theme-neutral min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-xl bg-(--theme-bg) shadow-[0_1px_3px_0_rgb(15_23_42/0.06),0_1px_2px_-1px_rgb(15_23_42/0.04)]'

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
        className="relative grid size-8 shrink-0 place-items-center rounded-full bg-white text-[11px] font-semibold text-(--theme-text-700) ring-1 ring-(--theme-border-strong)"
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
