import { CalendarX2, MapPin, Video } from 'lucide-react'
import { EmptyState } from './empty-state'
import { useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import type { AgendaDay, DatedSlot } from '../lib/agenda'
import { layoutLanes, slotKey } from '../lib/agenda'
import { contrastText } from '../lib/color'
import { formatDateLong } from '../lib/dates'
import { cn, initials } from '../lib/misc'
import { lastPointerWasTouch } from '../lib/pointer'
import { ROW_HEIGHT, STEP, formatMinutes, formatRange } from '../lib/time'
import type { Schedule } from '../types'

type Props = {
  /** Os dias do período (com os horários já filtrados). */
  days: AgendaDay[]
  /** As colunas: os cronogramas que passam no filtro, na ordem da barra lateral. */
  schedules: Schedule[]
  today: string
  activeSlotKey: string | null
  onOpenSlot: (slot: DatedSlot) => void
  onSlotContextMenu?: (slot: DatedSlot, x: number, y: number) => void
  /** Só para ver (link compartilhado): o clique abre o horário só para ver, sem o menu do botão direito. */
  readOnly: boolean
  /** O dia já está no título do header (um dia só): sem a linha do dia. */
  dayInTitle?: boolean
}

/** Coluna dos agendamentos sem cronograma (avulsos), quando algum dia tem um. */
const NO_SCHEDULE = '__avulsos__'

/**
 * A agenda em grade: os dias do período um embaixo do outro (os sem horário não aparecem), cada um com a linha do dia
 * (o nome, "Hoje" e a contagem, como na lista) e, embaixo, os horários à esquerda, como na grade do cronograma; uma
 * coluna por cronograma, com a bolinha e o nome no cabeçalho fixo. Os horários são blocos: livres, claros com a cor da
 * categoria na borda; agendados, na cor da categoria, com o título e o local. Clicar agenda (ou abre o agendamento),
 * como na lista; o botão direito abre as opções. Com um dia só, as linhas esticam para ocupar a altura toda; ao abrir
 * (ou trocar de período), rola até hoje, se estiver nele.
 */
export function AgendaGrid({
  days,
  schedules,
  today,
  activeSlotKey,
  onOpenSlot,
  onSlotContextMenu,
  readOnly,
  dayInTitle,
}: Props) {
  const shown = days.filter((d) => d.slots.length > 0)
  const allSlots = shown.flatMap((d) => d.slots)

  const columns: { id: string; name: string; avulso?: boolean }[] = [
    ...schedules.map((s) => ({ id: s.id, name: s.name })),
    ...(allSlots.some((s) => !s.scheduleId) ? [{ id: NO_SCHEDULE, name: 'Sem profissional', avulso: true }] : []),
  ]
  const columnOf = (s: DatedSlot) => s.scheduleId ?? NO_SCHEDULE

  // Período da grade (o mesmo em todos os dias): o dos cronogramas mostrados, esticado até os horários que ficarem
  // fora; em horas cheias.
  const starts = [...schedules.map((s) => s.grid.startMinutes), ...allSlots.map((s) => s.startMinutes)]
  const ends = [...schedules.map((s) => s.grid.endMinutes), ...allSlots.map((s) => s.endMinutes)]
  const startMinutes = starts.length ? Math.floor(Math.min(...starts) / 60) * 60 : 8 * 60
  const endMinutes = ends.length ? Math.ceil(Math.max(...ends) / 60) * 60 : 18 * 60
  const rows = Math.max(1, (endMinutes - startMinutes) / STEP)
  const rowStarts = Array.from({ length: rows }, (_, i) => startMinutes + i * STEP)

  const scrollRef = useRef<HTMLDivElement>(null)
  const headerRef = useRef<HTMLDivElement>(null)
  const [rowHeight, setRowHeight] = useState(ROW_HEIGHT)
  const [headerHeight, setHeaderHeight] = useState(0)
  const single = shown.length === 1
  useLayoutEffect(() => {
    const container = scrollRef.current
    if (!container) return
    const update = () => {
      const header = headerRef.current?.offsetHeight ?? 0
      setHeaderHeight(header)
      // Um dia só: as linhas esticam (descontando o cabeçalho e a linha do dia), como na grade do cronograma.
      const dayRow = container.querySelector<HTMLElement>('[data-day-row]')?.offsetHeight ?? 0
      setRowHeight(single ? Math.max(ROW_HEIGHT, (container.clientHeight - header - dayRow) / rows) : ROW_HEIGHT)
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(container)
    return () => observer.disconnect()
  }, [rows, single])

  // Ao abrir ou trocar de período: hoje no topo (embaixo do cabeçalho), se estiver no período; senão, o começo.
  const rangeKey = days.map((d) => d.date).join()
  useLayoutEffect(() => {
    const container = scrollRef.current
    if (!container) return
    const target = container.querySelector<HTMLElement>(`[data-day="${today}"]`)
    container.scrollTop = target ? target.offsetTop - (headerRef.current?.offsetHeight ?? 0) : 0
  }, [rangeKey, today])

  const gridHeight = `calc(var(--row-h) * ${rows})`
  const booked = (day: AgendaDay) => day.slots.filter((s) => s.appointment).length

  if (shown.length === 0)
    return (
      <div className="flex min-h-0 flex-1 overflow-y-auto">
        <EmptyState
          icon={<CalendarX2 size={24} />}
          title="Nenhum horário nessas datas"
          text="Os horários vêm dos cronogramas dos profissionais. Escolha outro período ou monte os cronogramas."
        />
      </div>
    )

  return (
    <div
      ref={scrollRef}
      style={{ '--row-h': `${rowHeight}px` } as CSSProperties}
      className="relative min-h-0 flex-1 overflow-auto overscroll-contain"
    >
      <div className="relative min-w-full" style={{ width: `max(100%, ${56 + columns.length * 150}px)` }}>
        {/* Cabeçalho fixo: um cronograma por coluna (bolinha e nome). No link compartilhado, sem ele: o cronograma é um
            só, e o nome já está no header. */}
        {!readOnly && (
          <div
            ref={headerRef}
            className="sticky top-0 z-30 flex border-b border-(--theme-border-strong) bg-(--theme-bg) select-none"
          >
            <div className="sticky left-0 z-10 w-14 shrink-0 border-r border-(--theme-border) bg-(--theme-bg)" />
            {columns.map((c) => (
              <div
                key={c.id}
                className="flex min-w-0 flex-1 items-center justify-center gap-2 border-r border-(--theme-border) px-2 py-2 last:border-r-0"
              >
                {!c.avulso && (
                  <span
                    aria-hidden
                    className="grid size-6 shrink-0 place-items-center rounded-full bg-white text-[10px] font-semibold text-(--theme-text-700) ring-1 ring-(--theme-border-strong)"
                  >
                    {initials(c.name)}
                  </span>
                )}
                <span
                  className={cn(
                    'truncate text-sm font-semibold',
                    c.avulso ? 'text-(--theme-text-500)' : 'text-(--theme-text-700)',
                  )}
                >
                  {c.name}
                </span>
              </div>
            ))}
          </div>
        )}

        {shown.map((day, i) => (
          <section
            key={day.date}
            data-day={day.date}
            aria-label={formatDateLong(day.date)}
            // Linha em cima de cada dia, separando do anterior (o primeiro já tem a do cabeçalho). Fica na seção, não na
            // linha do dia: presa no topo, ela não dobra a linha do cabeçalho.
            className={cn(i > 0 && 'border-t border-(--theme-border-strong)')}
          >
            {/* Linha do dia (fica no topo, embaixo do cabeçalho, enquanto rola os horários dele; sem ela quando o título já mostra o dia). */}
            {!dayInTitle && (
              <h3
                data-day-row
                className="sticky z-25 flex items-center border-b border-(--theme-border-strong) bg-(--theme-bg)/95 py-2 text-sm font-semibold text-(--theme-text-800) backdrop-blur"
                style={{ top: headerHeight }}
              >
                {/* (o texto fica parado à esquerda ao rolar na horizontal) */}
                <span className="sticky left-0 flex min-w-0 items-center gap-2 px-4">
                  <span className="truncate first-letter:uppercase">{formatDateLong(day.date)}</span>
                  {day.date === today && (
                    <span className="shrink-0 rounded-full bg-(--theme-accent) px-2 py-0.5 text-[11px] font-semibold text-white">
                      Hoje
                    </span>
                  )}
                </span>
                {/* As contagens no lado oposto, como na lista (paradas à direita ao rolar na horizontal). */}
                <span className="sticky right-0 ml-auto shrink-0 px-4 text-xs font-normal whitespace-nowrap text-(--theme-text-500)">
                  {/* No celular, curto: agendados/horários (ex.: 1/3). */}
                  <span className="sm:hidden">
                    {booked(day) > 0
                      ? `${booked(day)}/${day.slots.length}`
                      : `${day.slots.length} ${day.slots.length === 1 ? 'horário' : 'horários'}`}
                  </span>
                  <span className="max-sm:hidden">
                    {day.slots.length} {day.slots.length === 1 ? 'horário' : 'horários'}
                    {booked(day) > 0 && ` · ${booked(day)} ${booked(day) === 1 ? 'agendado' : 'agendados'}`}
                  </span>
                </span>
              </h3>
            )}

            <div className="flex">
              {/* Coluna fixa dos horários (só as horas cheias com rótulo). */}
              <div
                className="sticky left-0 z-20 w-14 shrink-0 border-r border-(--theme-border) bg-(--theme-bg)"
                style={{ height: gridHeight }}
              >
                {rowStarts.map((m) => (
                  <div
                    key={m}
                    className={cn(
                      'border-t pt-0.5 pr-1.5 text-right text-sm tabular-nums first:border-t-0',
                      m % 60 === 0
                        ? 'border-(--theme-border-strong) font-medium text-(--theme-text-600)'
                        : 'border-transparent',
                    )}
                    style={{ height: 'var(--row-h)' }}
                  >
                    {m % 60 === 0 && formatMinutes(m)}
                  </div>
                ))}
              </div>

              {columns.map((c) => {
                const own = day.slots.filter((s) => columnOf(s) === c.id)
                const lanes = layoutLanes(own)
                return (
                  <div
                    key={c.id}
                    className="relative min-w-0 flex-1 border-r border-(--theme-border) last:border-r-0"
                    style={{ height: gridHeight }}
                  >
                    {rowStarts.map((m) => (
                      <div
                        key={m}
                        aria-hidden
                        className={cn(
                          'pointer-events-none border-t first:border-t-0',
                          m % 60 === 0
                            ? 'border-(--theme-border-strong)'
                            : 'border-dashed border-(--theme-border-soft)',
                        )}
                        style={{ height: 'var(--row-h)' }}
                      />
                    ))}
                    {own.map((slot, i) => (
                      <SlotBlock
                        key={slotKey(slot)}
                        slot={slot}
                        top={(slot.startMinutes - startMinutes) / STEP}
                        span={(slot.endMinutes - slot.startMinutes) / STEP}
                        lane={lanes[i]}
                        active={slotKey(slot) === activeSlotKey}
                        readOnly={readOnly}
                        onOpen={() => onOpenSlot(slot)}
                        onContextMenu={onSlotContextMenu && ((x: number, y: number) => onSlotContextMenu(slot, x, y))}
                      />
                    ))}
                  </div>
                )
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}

/** Um horário na grade: livre (claro, com a cor da categoria na borda) ou agendado (na cor da categoria). */
function SlotBlock({
  slot,
  top,
  span,
  lane,
  active,
  readOnly,
  onOpen,
  onContextMenu,
}: {
  slot: DatedSlot
  /** Início e duração, em linhas de 30 min. */
  top: number
  span: number
  lane: { lane: number; lanes: number }
  active: boolean
  readOnly: boolean
  onOpen: () => void
  onContextMenu?: (x: number, y: number) => void
}) {
  const { appointment } = slot
  const color = slot.categoryColor ?? '#cbd5e1'
  const time = formatRange(slot.startMinutes, slot.endMinutes)
  const place = appointment?.mode
    ? appointment.location?.replace(/^https?:\/\//, '') || (appointment.mode === 'online' ? 'Online' : 'Presencial')
    : undefined
  const style: CSSProperties = {
    // (mesmo espaço dos blocos da grade do cronograma)
    top: `calc(var(--row-h) * ${top} + 2px)`,
    height: `calc(var(--row-h) * ${span} - 3px)`,
    left: `calc(${(lane.lane / lane.lanes) * 100}% + 2px)`,
    width: `calc(${100 / lane.lanes}% - 4px)`,
    ...(appointment
      ? { backgroundColor: color, color: contrastText(color) }
      : { backgroundColor: `color-mix(in oklab, ${color} 22%, white)`, borderLeftColor: color }),
  }
  const content = appointment ? (
    <>
      <span className="truncate font-semibold">{appointment.title}</span>
      <span className="truncate text-xs opacity-80">{time}</span>
      {place && (
        <span className="flex min-w-0 items-center gap-1 text-xs opacity-80">
          {appointment.mode === 'presencial' && <MapPin size={12} className="shrink-0" />}
          {appointment.mode === 'online' && <Video size={12} className="shrink-0" />}
          <span className="truncate">{place}</span>
        </span>
      )}
    </>
  ) : (
    <>
      <span className="truncate text-(--theme-text-700)">
        Livre <span className="text-(--theme-text-500)">· {slot.categoryName}</span>
      </span>
      <span className="truncate text-xs text-(--theme-text-500)">{time}</span>
    </>
  )
  const className = cn(
    'absolute flex flex-col overflow-hidden rounded-md px-1.5 py-1 text-left text-sm leading-tight',
    !appointment && 'border-l-[3px]',
    active && 'ring-2 ring-(--theme-accent) ring-offset-1',
  )
  return (
    <button
      type="button"
      data-slot-row={slotKey(slot)}
      // (o popover do horário abre ao lado do bloco, como o da atividade no cronograma)
      data-grid-slot
      aria-expanded={active}
      onClick={onOpen}
      onContextMenu={(e) => {
        if (readOnly || !onContextMenu || lastPointerWasTouch()) return
        e.preventDefault()
        onContextMenu(e.clientX, e.clientY)
      }}
      aria-label={
        appointment
          ? [time, slot.scheduleName].filter(Boolean).join(', ') + `: ${appointment.title}`
          : readOnly
            ? `${time}: livre (${slot.categoryName})`
            : `Agendar ${time} com ${slot.scheduleName} (${slot.categoryName})`
      }
      className={cn(
        className,
        'cursor-pointer outline-none hover:brightness-95 focus-visible:ring-2 focus-visible:ring-(--theme-accent)',
      )}
      style={style}
    >
      {content}
    </button>
  )
}
