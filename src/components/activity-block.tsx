import { Pencil, Plus } from 'lucide-react'
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react'
import { contrastText, withAlpha } from '../lib/color'
import { lastPointerWasTouch } from '../lib/pointer'
import { cn } from '../lib/misc'
import { TooltipButton } from './tooltip'
import { DAYS, STEP, formatRange } from '../lib/time'
import type { Activity, Category, TimeRange } from '../types'

const FALLBACK_COLOR = '#64748b'

/**
 * Botão de canto (✎ na atividade em foco, + na área selecionada): redondo, 24×24px, na cor de destaque. Não inicia arraste
 * nem seleção na grade (o pointerdown não passa para o bloco/coluna).
 */
function CornerButton({
  compact,
  label,
  onClick,
  children,
}: {
  compact: boolean
  label: string
  onClick: () => void
  children: ReactNode
}) {
  return (
    <TooltipButton
      content={label}
      side="top"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
      className={cn(
        'pointer-events-auto absolute right-1 z-10 grid size-6 cursor-pointer place-items-center rounded-full bg-(--theme-accent) text-white shadow-sm outline-none hover:bg-[color-mix(in_oklab,var(--theme-accent)_85%,white)] focus-visible:ring-2 focus-visible:ring-(--theme-accent) focus-visible:ring-offset-1',
        compact ? 'top-1/2 -translate-y-1/2' : 'top-1',
      )}
      aria-label={label}
    >
      {children}
    </TooltipButton>
  )
}

/** Posição e altura em CSS, em função de --row-h (altura de uma linha de 30 min). */
function geometry(range: Pick<TimeRange, 'startMinutes' | 'endMinutes'>, dayStart: number) {
  const rowsFromTop = (range.startMinutes - dayStart) / STEP
  const rows = (range.endMinutes - range.startMinutes) / STEP
  return {
    // Mesmo espaço (1px) entre o bloco e as linhas da grade em cima/embaixo e nas laterais: entre dois blocos vizinhos
    // fica sempre 1px + a linha de 1px + 1px, na vertical e na horizontal. A linha de cima de cada linha da grade ocupa
    // o 1º px, por isso o +2px.
    top: `calc(var(--row-h) * ${rowsFromTop} + 2px)`,
    height: `calc(var(--row-h) * ${rows} - 3px)`,
  }
}

type Props = {
  activity: Activity
  category: Category | undefined
  /** Início do período da grade, em minutos. */
  dayStart: number
  selected: boolean
  /** Única selecionada: mostra as alças de esticar (com várias selecionadas, não). */
  controls: boolean
  /** O popover de edição desta atividade está aberto: o botão ✎ some (as alças continuam). */
  editing?: boolean
  dimmed: boolean
  onPointerDown: (e: ReactPointerEvent, mode: 'move' | 'resize-start' | 'resize-end') => void
  /** Abre o popover de edição (botão ✎ ou Enter). */
  onEdit: () => void
  /** Clique com o botão direito: abre o menu de ações no ponto (x, y) da tela. */
  onContextMenu?: (x: number, y: number) => void
  /** Com duas ou mais selecionadas: bolinha no meio que, arrastada até outra selecionada, troca as duas de lugar. */
  onSwapStart?: (e: ReactPointerEvent) => void
  /** Durante a troca: a arrastada ('source') ou a que está sob o ponteiro ('target'). */
  swapRole?: 'source' | 'target'
  /** Só para ver (link compartilhado): sem arrastar, esticar nem selecionar; clique ou Enter chamam `onEdit` (ver). */
  viewOnly?: boolean
}

/**
 * Bloco de uma atividade na grade. Um clique seleciona (o bloco fica em foco, com as alças de
 * redimensionar à mostra); outro clique, o botão ✎ ou Enter abrem o popover de edição.
 */
export function ActivityBlock({
  activity,
  category,
  dayStart,
  selected,
  controls,
  editing = false,
  onPointerDown,
  onEdit,
  onContextMenu,
  dimmed,
  onSwapStart,
  swapRole,
  viewOnly = false,
}: Props) {
  const color = category?.color ?? FALLBACK_COLOR
  const text = contrastText(color)
  const typeName = category?.name ?? 'Categoria removida'
  const time = formatRange(activity.startMinutes, activity.endMinutes)
  const { top, height } = geometry(activity, dayStart)
  const compact = activity.endMinutes - activity.startMinutes <= STEP
  const showEdit = controls && !editing
  const tooltip = [typeName, `${DAYS[activity.day]}, ${time}`, activity.description].filter(Boolean).join('\n')

  const handle = (mode: 'resize-start' | 'resize-end') => (e: ReactPointerEvent) => onPointerDown(e, mode)

  return (
    <div
      role="button"
      tabIndex={0}
      title={tooltip}
      aria-label={tooltip.replaceAll('\n', ' — ')}
      aria-pressed={viewOnly ? undefined : selected}
      aria-haspopup={viewOnly ? 'dialog' : undefined}
      data-activity
      data-activity-id={activity.id}
      onClick={viewOnly ? onEdit : undefined}
      onPointerDown={(e) => {
        if (viewOnly) return
        // O arraste cancela o foco padrão do navegador; foca o bloco à mão (o atalho Delete age nele).
        if (e.button === 0) e.currentTarget.focus({ preventScroll: true })
        onPointerDown(e, 'move')
      }}
      // Botão direito: menu de ações da atividade. Ctrl+clique no macOS (seleção múltipla) também gera
      // "contextmenu": aí não abre nada (nem o menu do navegador).
      onContextMenu={(e) => {
        if (viewOnly) return
        e.preventDefault()
        // (no celular, segurar o dedo é para arrastar: o "contextmenu" que ele dispara não abre o menu)
        if (!e.ctrlKey && !lastPointerWasTouch()) onContextMenu?.(e.clientX, e.clientY)
      }}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault()
          onEdit()
        }
      }}
      className={cn(
        'group absolute inset-x-px z-10 touch-pan-y overflow-hidden rounded-md px-1.5 shadow-sm outline-none',
        viewOnly ? 'cursor-pointer hover:brightness-95' : 'cursor-grab active:cursor-grabbing',
        'transition-[box-shadow,opacity,scale,filter] focus-visible:ring-2 focus-visible:ring-(--theme-accent) focus-visible:ring-offset-1',
        selected && 'ring-2 ring-(--theme-accent) ring-offset-1',
        dimmed && 'opacity-35',
        swapRole === 'source' && 'opacity-60',
        swapRole === 'target' && 'scale-[0.96] brightness-95',
      )}
      style={{ top, height, backgroundColor: color, color: text }}
    >
      {compact ? (
        <div className={cn('flex h-full items-center gap-1.5 truncate text-sm leading-none', showEdit && 'pr-7')}>
          <span className="truncate font-semibold">{typeName}</span>
          {/* Bloco de 30 min com descrição: sem o horário, para a descrição caber (o horário fica no tooltip). */}
          {activity.description ? (
            <span className="truncate opacity-90">· {activity.description}</span>
          ) : (
            <span className="shrink-0 text-xs opacity-80">{time}</span>
          )}
        </div>
      ) : (
        <div className={cn('flex h-full flex-col py-1 text-sm leading-tight', showEdit && 'pr-7')}>
          <span className="truncate font-semibold">{typeName}</span>
          <span className="truncate text-xs opacity-80">{time}</span>
          {activity.description && (
            <span className="mt-0.5 line-clamp-3 whitespace-pre-line opacity-95">{activity.description}</span>
          )}
        </div>
      )}

      {/* Bolinha de troca: arrastar até outra selecionada troca as duas de lugar. */}
      {onSwapStart && (
        <span
          aria-hidden
          title="Arraste até outra atividade selecionada para trocar as duas de lugar"
          onPointerDown={(e) => {
            if (e.button !== 0) return
            e.stopPropagation()
            e.preventDefault()
            onSwapStart(e)
          }}
          className="group/swap pointer-events-auto absolute top-1/2 left-1/2 z-10 grid size-6 -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none place-items-center active:cursor-grabbing"
        >
          <span
            className={cn(
              'grid size-4 place-items-center rounded-full border-[1.5px] border-current transition-opacity group-hover/swap:opacity-90',
              swapRole === 'source' ? 'opacity-90' : 'opacity-60',
            )}
          >
            <span className="size-1.5 rounded-full bg-current" />
          </span>
        </span>
      )}

      {/* Botão ✎ (abre o popover): só na atividade em foco (a única selecionada), com o popover dela fechado. */}
      {showEdit && (
        <CornerButton compact={compact} label="Editar atividade" onClick={onEdit}>
          <Pencil size={13} strokeWidth={2.25} />
        </CornerButton>
      )}

      {/* Alças de redimensionamento (superior e inferior): visíveis no hover e quando é a única selecionada */}
      {!viewOnly && (
        <>
          <div
            aria-hidden
            onPointerDown={handle('resize-start')}
            className="absolute inset-x-0 top-0 h-2 cursor-ns-resize"
          >
            <div
              className={cn(
                'mx-auto mt-0.5 h-1 w-6 rounded-full bg-current transition-opacity group-hover:opacity-50',
                controls ? 'opacity-60' : 'opacity-0',
              )}
            />
          </div>
          <div
            aria-hidden
            onPointerDown={handle('resize-end')}
            className="absolute inset-x-0 bottom-0 flex h-2 cursor-ns-resize items-end"
          >
            <div
              className={cn(
                'mx-auto mb-0.5 h-1 w-6 rounded-full bg-current transition-opacity group-hover:opacity-50',
                controls ? 'opacity-60' : 'opacity-0',
              )}
            />
          </div>
        </>
      )}
    </div>
  )
}

type GhostProps = {
  range: TimeRange
  color: string | undefined
  valid: boolean
  dayStart: number
  /** Bloco provisório da atividade sendo criada (âncora do popover). */
  draft?: boolean
  /** Área selecionada (ainda sem popover): mostra o botão + que abre o popover de criação. */
  onAdd?: () => void
}

/** Prévia da posição final durante o arraste. Fica vermelha se houver conflito. */
export function ActivityGhost({ range, color, valid, dayStart, draft, onAdd }: GhostProps) {
  const { top, height } = geometry(range, dayStart)
  const compact = range.endMinutes - range.startMinutes <= STEP
  const base = color ?? '#475569'
  return (
    <div
      aria-hidden={!onAdd || undefined}
      data-activity-draft={draft || undefined}
      className={cn(
        'absolute inset-x-px z-20 flex items-start rounded-md border-2 border-dashed px-1.5 py-0.5 text-sm font-semibold',
        // Não captura o ponteiro: clicar ou arrastar por cima dele faz uma nova seleção na grade (só o + é clicável).
        'pointer-events-none',
        !valid && 'border-red-600 bg-red-50/95 text-red-700',
      )}
      style={
        valid
          ? { top, height, borderColor: base, backgroundColor: withAlpha(base, 0.28), color: '#0f172a' }
          : { top, height }
      }
    >
      <span className="truncate">
        {formatRange(range.startMinutes, range.endMinutes)}
        {!valid && ' · conflito'}
      </span>
      {onAdd && (
        <CornerButton compact={compact} label="Nova atividade" onClick={onAdd}>
          <Plus size={15} />
        </CornerButton>
      )}
    </div>
  )
}
