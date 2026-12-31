import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent, ReactNode, RefObject } from 'react'
import { useGridDrag } from '../hooks/use-grid-drag'
import { useMarqueeSelect } from '../hooks/use-marquee-select'
import { validateActivity } from '../lib/conflict'
import { contrastText } from '../lib/color'
import { cn } from '../lib/misc'
import { lastPointerWasTouch } from '../lib/pointer'
import {
  DAYS,
  DAY_SHORT,
  ROW_HEIGHT,
  STEP,
  cellAtOffset,
  formatMinutes,
  formatRange,
  rowCount,
  todayIndex,
} from '../lib/time'
import type { CSSProperties } from 'react'
import type { DayIndex, GridSettings, Activity, Category, TimeRange } from '../types'
import { Plus } from 'lucide-react'
import { ActivityBlock, ActivityGhost } from './activity-block'
import { TooltipButton } from './tooltip'

export type ScheduleGridProps = {
  scheduleId: string
  /** Cenário do cronograma aberto na grade. */
  scenarioId: string
  /** Atividades do cenário aberto. */
  activities: Activity[]
  categories: Map<string, Category>
  /** Dias exibidos e período da grade. */
  grid: GridSettings
  /** Atividades selecionadas (Ctrl/⌘+clique seleciona várias). */
  selectedIds: ReadonlySet<string>
  /** Área escolhida (clique ou arraste); `days`: todos os dias da seleção (arrastando na horizontal). */
  onCreate: (range: TimeRange, clicked: boolean, days: DayIndex[]) => void
  onCommit: (activityId: string, range: TimeRange) => void
  /** Arraste com Alt: cópia da atividade no lugar em que foi solta. */
  onCopy: (activity: Activity, range: TimeRange) => void
  /** Várias selecionadas movidas juntas (arrastando uma delas). */
  onCommitGroup: (moves: { id: string; range: TimeRange }[]) => void
  /** Várias selecionadas arrastadas juntas com Alt: cópias. */
  onCopyGroup: (items: { activity: Activity; range: TimeRange }[]) => void
  /** Clique com o botão direito numa atividade: menu de ações no ponto (x, y). */
  onActivityContextMenu?: (activity: Activity, x: number, y: number) => void
  /** Clique com o botão direito numa área vazia: célula clicada e ponto (x, y) da tela. */
  onCellContextMenu?: (cell: { day: DayIndex; startMinutes: number }, x: number, y: number) => void
  onActivityClick: (activity: Activity, additive: boolean) => void
  /** Abre o popover de edição da atividade (botão ✎ ou Enter). */
  onActivityEdit: (activity: Activity) => void
  /** Um arraste na grade começou (criar, mover ou esticar). */
  onDragStart?: () => void
  /** Atividade sendo criada (o popover está aberto): mostra um bloco provisório na grade. */
  draft?: TimeRange | null
  /** Ao criar em vários dias: todos os dias escolhidos (um bloco provisório em cada; o de `draft.day` é a âncora). */
  draftDays?: DayIndex[]
  /** Área selecionada sem popover: o botão + no contorno chama isto (abre o popover de criação). */
  onDraftAdd?: () => void
  /** Atividade com o popover de edição aberto (o botão ✎ dela some). */
  editingId?: string
  /** Editando com vários dias: período do formulário e dias escolhidos (prévia nos dias fora do dia atual da atividade). */
  editCopies?: { range: TimeRange; days: DayIndex[] }
  /** Recebe uma função que diz qual célula (dia e horário) está num ponto da tela, ou null fora da grade. */
  cellLocatorRef?: RefObject<CellLocator | null>
  /** Clique no cabeçalho de um dia. `additive` = Ctrl/⌘ pressionado. */
  onDayHeaderClick?: (day: DayIndex, additive: boolean) => void
  /** Clique no canto do cabeçalho, antes do primeiro dia: seleciona todas as atividades (de novo: desfaz). */
  onSelectAll?: () => void
  /** Dias em foco (cabeçalhos clicados): destacados na grade. */
  focusedDays?: ReadonlySet<DayIndex>
  /** Seleção por área (Ctrl/⌘ + arrastar num espaço vazio): nova seleção de atividades. */
  onMarqueeSelect?: (ids: ReadonlySet<string>) => void
  /** Painel à direita aberto ("Mais detalhes"): o card também arredonda o canto superior direito. */
  sidePanelOpen?: boolean
  /** Bolinha de uma selecionada solta em outra selecionada: as duas trocam de lugar. */
  onSwap?: (fromId: string, toId: string) => void
  /** A grade não encosta na direita nem no fim da tela (desktop): todos os cantos arredondados. */
  roundedBottom?: boolean
  /** Embaixo da grade, dentro do card e fora da rolagem (as abas dos cenários). */
  footer?: ReactNode
  /** À esquerda da grade, dentro do card e fora da rolagem (as bolinhas dos profissionais, para trocar de cronograma). */
  leading?: ReactNode
  /**
   * Só para ver (link compartilhado): a grade não cria, não arrasta nem seleciona; clicar numa atividade (ou Enter nela)
   * chama `onActivityView` (abre o popover só para ver).
   */
  readOnly?: boolean
  onActivityView?: (activity: Activity) => void
}

export type CellLocator = (clientX: number, clientY: number) => { day: DayIndex; startMinutes: number } | null

const NO_DAYS: ReadonlySet<DayIndex> = new Set()

/** Altura máxima (px) que as linhas ocupam na impressão, para o cronograma caber numa página A4. */
const PRINT_GRID_HEIGHT = 780

/**
 * Grade semanal: uma coluna por dia configurado × linhas de 30 min no período configurado
 * (padrão: segunda a sábado, 08:00–21:00). Cabeçalho e coluna de horários ficam fixos (sticky).
 * No celular mostra um dia por vez, com abas.
 */
export function ScheduleGrid({
  scheduleId,
  scenarioId,
  activities,
  categories,
  grid,
  selectedIds,
  onCreate,
  onCommit,
  onCopy,
  onCommitGroup,
  onCopyGroup,
  onActivityContextMenu,
  onCellContextMenu,
  onActivityClick,
  onActivityEdit,
  onDragStart,
  draft,
  draftDays,
  onDraftAdd,
  editingId,
  editCopies,
  cellLocatorRef,
  onDayHeaderClick,
  onSelectAll,
  focusedDays = NO_DAYS,
  sidePanelOpen = false,
  roundedBottom = false,
  footer,
  leading,
  onSwap,
  onMarqueeSelect,
  readOnly = false,
  onActivityView,
}: ScheduleGridProps) {
  const { days, startMinutes } = grid
  const rows = rowCount(grid)
  const rowStarts = useMemo(() => Array.from({ length: rows }, (_, i) => startMinutes + i * STEP), [rows, startMinutes])

  const scrollRef = useRef<HTMLDivElement>(null)
  const columnRefs = useRef<Array<HTMLDivElement | null>>([])
  const headerRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const [preferredDay, setPreferredDay] = useState<DayIndex>(() => todayIndex())
  // Dia exibido no celular: o escolhido (ou hoje), se estiver habilitado; senão, o primeiro dia.
  const activeDay = days.includes(preferredDay) ? preferredDay : days[0]

  // As linhas esticam para a grade ocupar toda a altura disponível (mínimo de ROW_HEIGHT px).
  // A altura vai para a variável CSS --row-h; na impressão o CSS a fixa em ROW_HEIGHT.
  const [rowHeight, setRowHeight] = useState(ROW_HEIGHT)
  /** Célula vazia sob o mouse (onde dá para adicionar uma atividade): realçada no hover. */
  const [hoverCell, setHoverCell] = useState<{ day: DayIndex; startMinutes: number } | null>(null)
  useLayoutEffect(() => {
    const container = scrollRef.current
    if (!container) return
    const update = () => {
      // Sem arredondar a altura das linhas (pode ter fração de px): assim não sobra espaço embaixo e as divisórias das
      // colunas vão até o fim.
      const available = container.clientHeight - (headerRef.current?.offsetHeight ?? 0)
      setRowHeight(Math.max(ROW_HEIGHT, available / rows))
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(container)
    return () => observer.disconnect()
  }, [rows])
  const gridHeight = `calc(var(--row-h) * ${rows})`
  const printRowHeight = Math.min(ROW_HEIGHT, Math.floor(PRINT_GRID_HEIGHT / rows))

  const getColumn = useCallback((day: DayIndex) => columnRefs.current[day] ?? null, [])

  // Localizador de célula (usado para colar uma atividade onde está o mouse).
  useLayoutEffect(() => {
    if (!cellLocatorRef) return
    cellLocatorRef.current = (x, y) => {
      const visible = scrollRef.current?.getBoundingClientRect()
      const header = headerRef.current?.getBoundingClientRect()
      if (!visible || y < (header?.bottom ?? visible.top) || y >= visible.bottom) return null
      for (const day of days) {
        const r = columnRefs.current[day]?.getBoundingClientRect()
        if (r && r.width > 0 && x >= r.left && x < r.right && y >= r.top && y < r.bottom) {
          return { day, startMinutes: cellAtOffset(y - r.top, rowHeight, grid.startMinutes, grid.endMinutes) }
        }
      }
      return null
    }
    return () => {
      cellLocatorRef.current = null
    }
  })

  const { preview, startCreate, startActivityDrag } = useGridDrag({
    scheduleId,
    scenarioId,
    rowHeight,
    grid,
    activities,
    selectedIds,
    getColumn,
    scrollContainer: scrollRef,
    onCreate,
    onCommit,
    onCopy,
    onCommitGroup,
    onCopyGroup,
    onActivityClick,
    onDragStart,
  })
  // Troca de lugar: a bolinha de uma selecionada arrastada até outra selecionada. Uma cópia do bloco
  // acompanha o ponteiro; soltar em cima da outra troca as duas, soltar fora ou Esc cancela.
  const [swap, setSwap] = useState<{
    fromId: string
    toId: string | null
    x: number
    y: number
    grab: { width: number; height: number; offsetX: number; offsetY: number }
  } | null>(null)

  const startSwap = (e: ReactPointerEvent, fromId: string) => {
    const block = (e.currentTarget as HTMLElement).closest('[data-activity-id]')
    const rect = block?.getBoundingClientRect()
    if (!rect) return
    const grab = {
      width: rect.width,
      height: rect.height,
      offsetX: e.clientX - rect.left,
      offsetY: e.clientY - rect.top,
    }
    const targetAt = (x: number, y: number) => {
      const id = document.elementFromPoint(x, y)?.closest('[data-activity-id]')?.getAttribute('data-activity-id')
      return id && id !== fromId && selectedIds.has(id) ? id : null
    }
    setSwap({ fromId, toId: null, x: e.clientX, y: e.clientY, grab })
    const stop = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onCancel)
      window.removeEventListener('keydown', onKey, true)
      setSwap(null)
    }
    const onMove = (ev: PointerEvent) =>
      setSwap({ fromId, toId: targetAt(ev.clientX, ev.clientY), x: ev.clientX, y: ev.clientY, grab })
    const onUp = (ev: PointerEvent) => {
      const toId = targetAt(ev.clientX, ev.clientY)
      stop()
      if (toId) onSwap?.(fromId, toId)
    }
    const onCancel = () => stop()
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape') return
      ev.preventDefault()
      ev.stopPropagation()
      stop()
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onCancel)
    window.addEventListener('keydown', onKey, true)
  }
  const swapActivity = swap ? activities.find((a) => a.id === swap.fromId) : undefined
  const swapCategory = swapActivity ? categories.get(swapActivity.categoryId) : undefined

  const { marquee, startMarquee } = useMarqueeSelect({
    contentRef,
    selectedIds,
    onSelect: (ids) => onMarqueeSelect?.(ids),
  })

  // Ao montar (a grade é montada de novo ao trocar de profissional ou de cenário), as atividades entram com uma
  // animação curta, como na prévia da landing (ver `.schedule-enter` no index.css); depois, as que surgem (criar,
  // desfazer…) aparecem na hora.
  const [entering, setEntering] = useState(true)
  useEffect(() => {
    const timer = setTimeout(() => setEntering(false), 400)
    return () => clearTimeout(timer)
  }, [])

  const allFocused = days.length > 0 && days.every((d) => focusedDays.has(d))

  // No celular só a coluna ativa aparece; em telas maiores e na impressão, todas.
  const visibility = (day: DayIndex) => (day === activeDay ? 'flex' : 'hidden md:flex print:flex')

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      {/* Abas de dias (celular). A grade em si é um card colado na barra lateral e nas bordas direita e de baixo
          (só o canto superior esquerdo arredondado, sombra bem sutil, sem borda)
          e usa sempre as cores padrão (`theme-neutral`): fundo branco, divisórias e textos cinza. */}
      <div
        role="tablist"
        aria-label="Dia da semana"
        className="flex gap-1 overflow-x-auto px-3 pb-2 md:hidden print:hidden"
      >
        {days.map((day) => {
          const count = activities.filter((a) => a.day === day).length
          return (
            <button
              key={day}
              role="tab"
              aria-selected={day === activeDay}
              onClick={() => setPreferredDay(day)}
              className={cn(
                'flex-1 rounded-lg px-2 py-1.5 text-sm font-medium transition-colors',
                day === activeDay
                  ? 'bg-(--theme-accent) text-white'
                  : 'bg-white text-(--theme-text-600) ring-1 ring-slate-200',
              )}
            >
              {DAY_SHORT[day]}
              {count > 0 && <span className="ml-1 text-xs opacity-60">{count}</span>}
            </button>
          )
        })}
      </div>

      {/*
        O card: à esquerda, `leading` (ex.: as bolinhas dos profissionais), na altura toda; ao lado, a grade (que rola)
        e, embaixo só dela, o rodapé (`footer`, ex.: as abas dos cenários). `leading` e o rodapé não rolam.
      */}
      <div
        className={cn(
          'theme-neutral flex min-h-0 flex-1 overflow-hidden rounded-tl-xl bg-(--theme-bg) shadow-[0_1px_3px_0_rgb(15_23_42/0.06),0_1px_2px_-1px_rgb(15_23_42/0.04)] print:overflow-visible print:rounded-none print:shadow-none print:border print:border-(--theme-border-strong)',
          // No desktop o painel fica ao lado (no celular ele vai para baixo da grade).
          sidePanelOpen && 'lg:rounded-tr-xl',
          roundedBottom && 'rounded-xl',
        )}
      >
        {leading}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div
            ref={scrollRef}
            style={{ '--row-h': `${rowHeight}px`, '--print-row-h': `${printRowHeight}px` } as CSSProperties}
            className={cn(
              'schedule-scroll relative [-webkit-touch-callout:none] min-h-0 min-w-0 flex-1 overflow-auto overscroll-contain print:overflow-visible',
              entering && 'schedule-enter',
            )}
          >
            <div
              ref={contentRef}
              // Ctrl/⌘ ou Shift + arrastar começando no cabeçalho dos dias ou na coluna dos horários também
              // faz a seleção por área (colunas e atividades tratam o próprio toque antes e não chegam aqui).
              onPointerDown={(e) => {
                if (onMarqueeSelect && (e.ctrlKey || e.metaKey || e.shiftKey)) startMarquee(e)
              }}
              className="relative min-w-full md:min-w-190"
            >
              {/* Cabeçalho fixo com os dias */}
              <div
                ref={headerRef}
                className="sticky top-0 z-30 flex border-b border-(--theme-border-strong) bg-(--theme-bg) select-none"
              >
                {/* Canto antes do primeiro dia: seleciona todas as atividades (todos os dias em foco). */}
                {onSelectAll ? (
                  <TooltipButton
                    content="Selecionar todas as atividades"
                    side="bottom"
                    onClick={onSelectAll}
                    aria-label="Selecionar todas as atividades"
                    aria-pressed={allFocused}
                    className={cn(
                      'sticky left-0 z-10 w-14 shrink-0 cursor-pointer border-r border-(--theme-border) transition-colors outline-none focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:ring-inset print:cursor-default',
                      allFocused ? 'bg-(--theme-accent)' : 'bg-(--theme-bg) hover:bg-slate-100',
                    )}
                  />
                ) : (
                  <div className="sticky left-0 z-10 w-14 shrink-0 border-r border-(--theme-border) bg-(--theme-bg)" />
                )}
                {days.map((day) => (
                  <TooltipButton
                    key={day}
                    content={`Selecionar as atividades de ${DAYS[day].toLowerCase()} (Ctrl ou Shift + clique adiciona à seleção)`}
                    side="bottom"
                    onClick={(e) => onDayHeaderClick?.(day, e.ctrlKey || e.metaKey || e.shiftKey)}
                    // Shift+clique: sem selecionar o texto da página.
                    onMouseDown={(e) => e.shiftKey && e.preventDefault()}
                    // No macOS, Ctrl+clique vira clique direito (sem evento "click"): trata como seleção aditiva.
                    onContextMenu={(e) => {
                      if (!e.ctrlKey) return
                      e.preventDefault()
                      onDayHeaderClick?.(day, true)
                    }}
                    aria-pressed={focusedDays.has(day)}
                    className={cn(
                      'min-w-0 flex-1 cursor-pointer items-center justify-center border-r border-(--theme-border) py-2 text-sm font-semibold transition-colors outline-none last:border-r-0 focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:ring-inset print:cursor-default',
                      focusedDays.has(day)
                        ? 'bg-(--theme-accent) text-white'
                        : 'text-(--theme-text-700) hover:bg-slate-900/5',
                      visibility(day),
                    )}
                  >
                    {DAYS[day]}
                  </TooltipButton>
                ))}
              </div>

              <div className="flex">
                {/* Coluna fixa de horários */}
                <div
                  className="sticky left-0 z-20 w-14 shrink-0 border-r border-(--theme-border) bg-(--theme-bg)"
                  style={{ height: gridHeight }}
                >
                  {rowStarts.map((m) => {
                    const fullHour = m % 60 === 0
                    return (
                      <div
                        key={m}
                        className={cn(
                          'border-t pr-1.5 pt-0.5 text-right text-sm tabular-nums',
                          // Só as horas cheias têm rótulo (e linha) na régua; as meias horas ficam em branco.
                          fullHour
                            ? 'border-(--theme-border-strong) font-medium text-(--theme-text-600)'
                            : 'border-transparent',
                        )}
                        style={{ height: 'var(--row-h)' }}
                      >
                        {fullHour && formatMinutes(m)}
                      </div>
                    )
                  })}
                </div>

                {/* Colunas dos dias */}
                {days.map((day) => (
                  <div
                    key={day}
                    ref={(el) => {
                      columnRefs.current[day] = el
                    }}
                    data-day={day}
                    aria-label={readOnly ? DAYS[day] : `${DAYS[day]}: clique e arraste para criar uma atividade`}
                    // Ctrl/⌘ ou Shift + arrastar num espaço vazio: seleção por área (em vez de escolher um período).
                    onPointerDown={(e) => {
                      if (readOnly) return
                      if (onMarqueeSelect && (e.ctrlKey || e.metaKey || e.shiftKey)) startMarquee(e)
                      else startCreate(e, day)
                    }}
                    onPointerMove={(e) => {
                      if (readOnly) return
                      // Só com mouse e fora de atividades, botões e arrastes; células ocupadas não ficam realçadas.
                      const blocked =
                        e.pointerType !== 'mouse' ||
                        e.buttons !== 0 ||
                        (e.target as Element).closest('[data-activity], button')
                      if (blocked) {
                        if (hoverCell) setHoverCell(null)
                        return
                      }
                      const offset = e.clientY - e.currentTarget.getBoundingClientRect().top
                      const start = cellAtOffset(offset, rowHeight, grid.startMinutes, grid.endMinutes)
                      const busy = activities.some(
                        (a) => a.day === day && a.startMinutes < start + STEP && a.endMinutes > start,
                      )
                      const next = busy ? null : { day, startMinutes: start }
                      if (next?.day !== hoverCell?.day || next?.startMinutes !== hoverCell?.startMinutes)
                        setHoverCell(next)
                    }}
                    onPointerLeave={() => setHoverCell(null)}
                    onContextMenu={(e) => {
                      // (o botão direito numa atividade é tratado por ela; só para ver, fica o menu do navegador)
                      if (readOnly || (e.target as Element).closest('[data-activity]')) return
                      e.preventDefault()
                      if (e.ctrlKey) return // Ctrl+clique no macOS: não é botão direito
                      if (lastPointerWasTouch()) return // celular: segurar o dedo é para escolher um período
                      const offset = e.clientY - e.currentTarget.getBoundingClientRect().top
                      const startMinutes = cellAtOffset(offset, rowHeight, grid.startMinutes, grid.endMinutes)
                      onCellContextMenu?.({ day, startMinutes }, e.clientX, e.clientY)
                    }}
                    className={cn(
                      'relative min-w-0 flex-1 touch-pan-y select-none flex-col border-r border-(--theme-border) last:border-r-0',
                      !readOnly && 'cursor-cell',
                      focusedDays.has(day) &&
                        // Coluna do dia em foco: contorno e um leve fundo na cor de destaque.
                        'bg-(--theme-accent)/[0.04] shadow-[inset_0_0_0_2px_var(--theme-accent)] print:bg-transparent print:shadow-none',
                      visibility(day),
                    )}
                    style={{ height: gridHeight }}
                  >
                    {rowStarts.map((m) => (
                      <div
                        key={m}
                        aria-hidden
                        className={cn(
                          'pointer-events-none border-t',
                          m % 60 === 0
                            ? 'border-(--theme-border-strong)'
                            : 'border-dashed border-(--theme-border-soft)',
                        )}
                        style={{ height: 'var(--row-h)' }}
                      />
                    ))}

                    {/* Hover numa célula vazia: realce com um + (clique ou arraste ali para adicionar). */}
                    {hoverCell?.day === day && !preview && (
                      <div
                        aria-hidden
                        className="pointer-events-none absolute inset-x-px grid place-items-center rounded-md bg-slate-900/5 text-(--theme-text-400) print:hidden"
                        style={{
                          // (mesmo espaço dos blocos de atividade: ver `geometry` em ActivityBlock)
                          top: `calc(var(--row-h) * ${(hoverCell.startMinutes - startMinutes) / STEP} + 2px)`,
                          height: 'calc(var(--row-h) - 3px)',
                        }}
                      >
                        <Plus size={14} className="opacity-70" />
                      </div>
                    )}

                    {activities
                      .filter((a) => a.day === day)
                      .map((activity) =>
                        readOnly ? (
                          <ActivityBlock
                            key={activity.id}
                            activity={activity}
                            category={categories.get(activity.categoryId)}
                            dayStart={startMinutes}
                            selected={false}
                            controls={false}
                            dimmed={false}
                            viewOnly
                            onPointerDown={() => {}}
                            onEdit={() => onActivityView?.(activity)}
                          />
                        ) : (
                          <ActivityBlock
                            key={activity.id}
                            activity={activity}
                            category={categories.get(activity.categoryId)}
                            dayStart={startMinutes}
                            selected={selectedIds.has(activity.id)}
                            controls={selectedIds.size === 1 && selectedIds.has(activity.id)}
                            editing={editingId === activity.id}
                            // Movendo (não copiando), a original fica esmaecida no lugar — inclusive as do grupo.
                            dimmed={
                              !!preview &&
                              !preview.copy &&
                              (preview.activityId === activity.id ||
                                !!preview.group?.some((g) => g.activityId === activity.id))
                            }
                            onPointerDown={(e, mode) =>
                              // Ctrl/⌘ ou Shift: seleção por área começando em cima da atividade (só o clique, sem
                              // arrastar, acrescenta ou tira ela da seleção). Senão, mover/esticar (Alt: copiar).
                              onMarqueeSelect && (e.ctrlKey || e.metaKey || e.shiftKey)
                                ? startMarquee(e, () => onActivityClick(activity, true))
                                : startActivityDrag(e, activity, mode)
                            }
                            onEdit={() => onActivityEdit(activity)}
                            onContextMenu={(x, y) => onActivityContextMenu?.(activity, x, y)}
                            onSwapStart={
                              onSwap && selectedIds.size > 1 && selectedIds.has(activity.id) && !preview
                                ? (e) => startSwap(e, activity.id)
                                : undefined
                            }
                            swapRole={
                              swap?.fromId === activity.id
                                ? 'source'
                                : swap?.toId === activity.id
                                  ? 'target'
                                  : undefined
                            }
                          />
                        ),
                      )}

                    {/* Bloco provisório (área selecionada): não é arrastável; clicar ou arrastar por cima faz uma nova seleção. */}
                    {draft && !preview && draft.day === day && (
                      <ActivityGhost
                        range={draft}
                        valid
                        dayStart={startMinutes}
                        color={undefined}
                        draft
                        onAdd={onDraftAdd}
                      />
                    )}
                    {/* Demais dias escolhidos ao criar em vários dias (vermelho se houver conflito naquele dia). */}
                    {draft && !preview && draft.day !== day && draftDays?.includes(day) && (
                      <ActivityGhost
                        range={{ ...draft, day }}
                        valid={
                          validateActivity(activities, { ...draft, day, scheduleId, scenarioId }, undefined, grid) ===
                          null
                        }
                        dayStart={startMinutes}
                        color={undefined}
                      />
                    )}

                    {/* Editando com vários dias: prévia de onde a atividade e as cópias vão ficar (fora do dia atual dela). */}
                    {editCopies &&
                      !preview &&
                      editCopies.days.length > 1 &&
                      editCopies.days.includes(day) &&
                      !activities.some((a) => a.id === editingId && a.day === day) && (
                        <ActivityGhost
                          range={{ ...editCopies.range, day }}
                          valid={
                            validateActivity(
                              activities,
                              { ...editCopies.range, day, scheduleId, scenarioId },
                              editingId,
                              grid,
                            ) === null
                          }
                          dayStart={startMinutes}
                          color={undefined}
                        />
                      )}

                    {/* Criando em vários dias (arraste na horizontal): a mesma faixa de horário nos outros dias. */}
                    {preview?.mode === 'create' && preview.day !== day && preview.days?.includes(day) && (
                      <ActivityGhost range={{ ...preview, day }} valid dayStart={startMinutes} color={undefined} />
                    )}
                    {preview && preview.day === day && (
                      <ActivityGhost
                        range={preview}
                        // Criando (seleção de um período): o estilo não muda ao passar por cima de outras atividades.
                        valid={preview.mode === 'create' || preview.valid}
                        dayStart={startMinutes}
                        color={preview.categoryId ? categories.get(preview.categoryId)?.color : undefined}
                      />
                    )}
                    {/* Movendo várias juntas: a prévia de cada uma das outras. */}
                    {preview?.group
                      ?.filter((g) => g.day === day)
                      .map((g) => (
                        <ActivityGhost
                          key={g.activityId}
                          range={g}
                          valid={preview.valid}
                          dayStart={startMinutes}
                          color={categories.get(g.categoryId)?.color}
                        />
                      ))}
                  </div>
                ))}
              </div>
              {/* Cópia do bloco acompanhando o ponteiro durante a troca de lugar */}
              {swap && swapActivity && (
                <div
                  aria-hidden
                  className="pointer-events-none fixed z-50 flex flex-col overflow-hidden rounded-md px-1.5 py-1 text-sm leading-tight shadow-lg ring-2 ring-(--theme-accent) ring-offset-1"
                  style={{
                    left: swap.x - swap.grab.offsetX,
                    top: swap.y - swap.grab.offsetY,
                    width: swap.grab.width,
                    height: swap.grab.height,
                    backgroundColor: swapCategory?.color ?? '#64748b',
                    color: contrastText(swapCategory?.color ?? '#64748b'),
                  }}
                >
                  <span className="truncate font-semibold">{swapCategory?.name ?? 'Categoria removida'}</span>
                  <span className="truncate text-xs opacity-80">
                    {formatRange(swapActivity.startMinutes, swapActivity.endMinutes)}
                  </span>
                </div>
              )}
              {/* Retângulo da seleção por área */}
              {marquee && (
                <div
                  aria-hidden
                  className="pointer-events-none absolute z-40 rounded-sm border border-(--theme-accent) bg-(--theme-accent)/10"
                  style={marquee}
                />
              )}
            </div>
          </div>
          {footer}
        </div>
      </div>
    </div>
  )
}
