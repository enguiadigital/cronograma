import { Pencil, Plus } from 'lucide-react'
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react'
import { contrastText, withAlpha } from '../lib/color'
import { lastPointerWasTouch } from '../lib/pointer'
import { cn } from '../lib/misc'
import { TooltipButton } from './Tooltip'
import { DAYS, STEP, formatRange } from '../lib/time'
import type { Activity, ActivityType, TimeRange } from '../types'

const FALLBACK_COLOR = '#64748b'

/**
 * Botão de canto (✎ na atividade em foco, + na área selecionada): redondo, 24×24px, na cor do tema. Não inicia arraste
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
      onDoubleClick={(e) => e.stopPropagation()}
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
    top: `calc(var(--row-h) * ${rowsFromTop} + 1px)`,
    height: `calc(var(--row-h) * ${rows} - 2px)`,
  }
}

type Props = {
  activity: Activity
  activityType: ActivityType | undefined
  /** Início do período da grade, em minutos. */
  dayStart: number
  selected: boolean
  /** Única selecionada: mostra as alças de esticar (com várias selecionadas, não). */
  controls: boolean
  /** O popover de edição desta atividade está aberto: o botão ✎ some (as alças continuam). */
  editing?: boolean
  dimmed: boolean
  onPointerDown: (e: ReactPointerEvent, mode: 'move' | 'resize-start' | 'resize-end') => void
  /** Abre o popover de edição (clique duplo ou Enter). */
  onEdit: () => void
  /** Clique com o botão direito: abre o menu de ações no ponto (x, y) da tela. */
  onContextMenu?: (x: number, y: number) => void
}

/**
 * Bloco de uma atividade na grade. Um clique seleciona (o bloco fica em foco, com as alças de
 * redimensionar à mostra); outro clique, clique duplo ou Enter abrem o popover de edição.
 */
export function ActivityBlock({
  activity,
  activityType,
  dayStart,
  selected,
  controls,
  editing = false,
  onPointerDown,
  onEdit,
  onContextMenu,
  dimmed,
}: Props) {
  const color = activityType?.color ?? FALLBACK_COLOR
  const text = contrastText(color)
  const typeName = activityType?.name ?? 'Categoria removida'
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
      aria-pressed={selected}
      data-activity
      data-activity-id={activity.id}
      onPointerDown={(e) => {
        // O arraste cancela o foco padrão do navegador; foca o bloco à mão (o atalho Delete age nele).
        if (e.button === 0) e.currentTarget.focus({ preventScroll: true })
        onPointerDown(e, 'move')
      }}
      onDoubleClick={(e) => {
        if (!e.ctrlKey && !e.metaKey) onEdit()
      }}
      // Botão direito: menu de ações da atividade. Ctrl+clique no macOS (seleção múltipla) também gera
      // "contextmenu": aí não abre nada (nem o menu do navegador).
      onContextMenu={(e) => {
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
        'group absolute inset-x-1 z-10 cursor-grab touch-pan-y overflow-hidden rounded-md px-1.5 shadow-sm outline-none',
        'transition-[box-shadow,opacity] active:cursor-grabbing focus-visible:ring-2 focus-visible:ring-(--theme-accent) focus-visible:ring-offset-1',
        selected && 'ring-2 ring-(--theme-accent) ring-offset-1',
        dimmed && 'opacity-35',
      )}
      style={{ top, height, backgroundColor: color, color: text }}
    >
      {compact ? (
        <div className={cn('flex h-full items-center gap-1.5 truncate text-sm leading-none', showEdit && 'pr-7')}>
          <span className="truncate font-semibold">{typeName}</span>
          <span className="shrink-0 text-xs opacity-80">{time}</span>
          {activity.description && <span className="truncate opacity-90">· {activity.description}</span>}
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

      {/* Botão ✎ (abre o popover): só na atividade em foco (a única selecionada), com o popover dela fechado. */}
      {showEdit && (
        <CornerButton compact={compact} label="Editar atividade" onClick={onEdit}>
          <Pencil size={13} strokeWidth={2.25} />
        </CornerButton>
      )}

      {/* Alças de redimensionamento (superior e inferior): visíveis no hover e quando é a única selecionada */}
      <div aria-hidden onPointerDown={handle('resize-start')} className="absolute inset-x-0 top-0 h-2 cursor-ns-resize">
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
  /** Bloco provisório arrastável: corpo = mover (inclusive para outro dia); bordas = esticar. */
  onPointerDown?: (e: ReactPointerEvent, mode: 'move' | 'resize-start' | 'resize-end') => void
  /** Esmaecido (a prévia do arraste está em outro lugar). */
  dimmed?: boolean
}

/** Prévia da posição final durante o arraste. Fica vermelha se houver conflito. */
export function ActivityGhost({ range, color, valid, dayStart, draft, onAdd, onPointerDown, dimmed }: GhostProps) {
  const { top, height } = geometry(range, dayStart)
  const compact = range.endMinutes - range.startMinutes <= STEP
  const base = color ?? '#475569'
  return (
    <div
      aria-hidden={!onAdd || undefined}
      data-activity-draft={draft || undefined}
      onPointerDown={onPointerDown && ((e) => onPointerDown(e, 'move'))}
      className={cn(
        'absolute inset-x-1 z-20 flex items-start rounded-md border-2 border-dashed px-1.5 py-0.5 text-sm font-semibold',
        onPointerDown ? 'group cursor-grab touch-pan-y' : 'pointer-events-none',
        dimmed && 'opacity-40',
        !valid && 'border-red-600 bg-red-50/95 text-red-700',
      )}
      style={
        valid
          ? {
              top,
              height,
              borderColor: base,
              backgroundColor: withAlpha(base, 0.28),
              color: '#0f172a',
            }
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
      {/* Alças para esticar (como nas atividades): aparecem no hover. */}
      {onPointerDown && (
        <>
          <div
            aria-hidden
            onPointerDown={(e) => onPointerDown(e, 'resize-start')}
            className="absolute inset-x-0 -top-0.5 h-2 cursor-ns-resize"
          >
            <div className="mx-auto mt-0.5 h-1 w-6 rounded-full bg-current opacity-0 transition-opacity group-hover:opacity-50" />
          </div>
          <div
            aria-hidden
            onPointerDown={(e) => onPointerDown(e, 'resize-end')}
            className="absolute inset-x-0 -bottom-0.5 flex h-2 cursor-ns-resize items-end"
          >
            <div className="mx-auto mb-0.5 h-1 w-6 rounded-full bg-current opacity-0 transition-opacity group-hover:opacity-50" />
          </div>
        </>
      )}
    </div>
  )
}
