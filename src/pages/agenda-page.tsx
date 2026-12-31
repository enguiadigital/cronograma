import {
  CalendarCheck,
  CalendarX2,
  Check,
  LayoutGrid,
  List,
  MapPin,
  NotebookPen,
  Plus,
  SearchX,
  SlidersHorizontal,
  Tags,
  Users,
  Video,
} from 'lucide-react'
import { EmptyState } from '../components/empty-state'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { loadAgendaPrefs, saveAgendaPrefs } from '../data/schedule-repository'
import type { AgendaDay, AgendaFilter, AgendaPeriod, AgendaView, DateRange, DatedSlot } from '../lib/agenda'
import {
  NO_FILTER,
  agendaDays,
  needsBookableChoice,
  filterSlots,
  parseAgendaPrefs,
  isBookable,
  isFiltering,
  monthOf,
  sameRange,
  slotKey,
  weekOf,
} from '../lib/agenda'
import { addDays, formatDateLong, todayISO } from '../lib/dates'
import { cn, initials } from '../lib/misc'
import { lastPointerWasTouch } from '../lib/pointer'
import { formatRange } from '../lib/time'
import { useMediaQuery } from '../hooks/use-media-query'
import type { AppData, Category } from '../types'
import { CategoryChecks, FilterPopover, ScheduleChecks } from '../components/agenda-filters'
import { AgendaGrid } from '../components/agenda-grid'
import { SidePanel } from '../components/details-panel'
import { useSidePanel } from '../hooks/use-details-panel'
import { PeriodPicker } from '../components/period-picker'
import type { PeriodPreset } from '../components/period-picker'
import { TooltipButton } from '../components/tooltip'
import { PageHeader } from '../components/page-header'

type Props = {
  data: AppData
  /** O horário com o popover de agendamento aberto (a linha fica destacada). */
  activeSlotKey: string | null
  /** Clique num horário: agendar (livre) ou abrir o agendamento dele. */
  onOpenSlot: (slot: DatedSlot) => void
  /** Botão direito num horário: o menu de opções dele, no ponto (x, y) da tela. */
  onSlotContextMenu?: (slot: DatedSlot, x: number, y: number) => void
  /**
   * Botão "Novo agendamento" à direita do header, à esquerda dos filtros (agendamento avulso, fora dos horários do
   * cronograma; o popover abre embaixo dele).
   */
  onNewAppointment?: () => void
  /** O popover do agendamento avulso novo está aberto (o botão fica marcado). */
  newAppointmentOpen?: boolean
  /** À esquerda do título (no celular, o logo). */
  headerStart?: ReactNode
  /** Guarda quais categorias aceitam agendamentos (as outras não). */
  onSaveBookable: (categoryIds: string[]) => void
  /** Abre Configurações › Categorias (sem nenhuma categoria, a agenda pede para criar). */
  onManageCategories: () => void
  /**
   * Só para ver (link compartilhado): sem o "Novo agendamento", sem as telas de configurar as categorias e sem o filtro
   * de cronograma (é um só); os horários não são clicáveis e o período e os filtros não ficam salvos.
   */
  readOnly?: boolean
  /**
   * Título do header (no link compartilhado, o nome do cronograma; o período fica no painel dos filtros). Sem ele, o
   * título é o período: tocar abre os atalhos e o calendário.
   */
  title?: string
  /** Sem nenhum cronograma: o botão "Novo cronograma" do aviso. */
  onCreateSchedule?: () => void
}

const PERIOD_OPTIONS: { value: Exclude<AgendaPeriod, 'custom'>; label: string; range: (today: string) => DateRange }[] =
  [
    { value: 'today', label: 'Hoje', range: (today) => ({ start: today, end: today }) },
    { value: 'week', label: 'Esta semana', range: (today) => weekOf(today) },
  ]

/** Atalhos (presets) do seletor de período. */
const RANGE_PRESETS: PeriodPreset[] = [
  { label: 'Hoje', range: (today) => ({ start: today, end: today }) },
  { label: 'Amanhã', range: (today) => ({ start: addDays(today, 1), end: addDays(today, 1) }) },
  { label: 'Ontem', range: (today) => ({ start: addDays(today, -1), end: addDays(today, -1) }) },
  { label: 'Esta semana', range: (today) => weekOf(today) },
  { label: 'Próxima semana', range: (today) => weekOf(addDays(today, 7)) },
  { label: 'Semana passada', range: (today) => weekOf(addDays(today, -7)) },
  { label: 'Este mês', range: (today) => monthOf(today) },
  { label: 'Próximo mês', range: (today) => monthOf(addDays(monthOf(today).end, 1)) },
]

/**
 * A agenda (caderno de agendamento): uma visualização dos horários das atividades dos cronogramas, dia a dia, num
 * período — por padrão, hoje. No header, no meio, o período (tocar abre os atalhos e o calendário); à direita, o "Novo agendamento" e o botão dos filtros, que abre
 * o painel ao lado (como o "Mais detalhes"; no celular, um drawer) com os cronogramas e as categorias. No meio, os horários e, embaixo, a situação (todos, livres ou
 * agendados) em abas e, à direita delas, o botão que troca entre lista e grade. Clicar num horário
 * agenda (ou abre o agendamento).
 */
export function AgendaPage({
  data,
  activeSlotKey,
  onOpenSlot,
  onSlotContextMenu,
  onNewAppointment,
  newAppointmentOpen,
  headerStart,
  onSaveBookable,
  onManageCategories,
  readOnly = false,
  title,
  onCreateSchedule,
}: Props) {
  const today = todayISO()
  // Período, datas escolhidas e filtros ficam salvos (voltam como estavam).
  const [saved] = useState(() => (readOnly ? parseAgendaPrefs(null) : loadAgendaPrefs()))
  // O período abre sempre em hoje (não fica salvo).
  const [period, setPeriod] = useState<AgendaPeriod>('today')
  const [customRange, setCustomRange] = useState<DateRange>(() => ({ start: today, end: today }))
  const range = period === 'custom' ? customRange : PERIOD_OPTIONS.find((o) => o.value === period)!.range(today)
  const [filter, setFilter] = useState<AgendaFilter>(saved.filter)
  const [view, setView] = useState<AgendaView>(saved.view)
  // Painel dos filtros: ao lado da agenda (abre como da última vez) ou, em telas menores, um drawer.
  const filtersPanel = useSidePanel(saved.filtersOpen)
  const filtersOpen = filtersPanel.panelOpen
  useEffect(() => {
    if (!readOnly) saveAgendaPrefs({ filter, view, filtersOpen })
  }, [filter, view, filtersOpen, readOnly])

  // Só as categorias que aceitam agendamentos entram no filtro; cronogramas e categorias que não existem mais
  // (excluídos) ou que não aceitam agendamentos não filtram.
  const bookable = data.categories.filter(isBookable)
  const active: AgendaFilter = {
    ...filter,
    scheduleIds: filter.scheduleIds.filter((id) => data.schedules.some((s) => s.id === id)),
    categoryIds: filter.categoryIds.filter((id) => bookable.some((c) => c.id === id)),
  }
  // Sem cronograma, ou configurando as categorias (ver AgendaDays): sem filtros.
  const setup =
    data.schedules.length === 0 || (!readOnly && (data.categories.length === 0 || needsBookableChoice(data.categories)))

  // Datas escolhidas: se forem as de hoje ou as da semana, marca essa opção.
  const pickRange = (r: DateRange) => {
    const preset = PERIOD_OPTIONS.find((o) => sameRange(o.range(today), r))
    if (preset) return setPeriod(preset.value)
    setCustomRange(r)
    setPeriod('custom')
  }

  // Período (no painel dos filtros): atalhos (hoje, amanhã, esta semana…) e o calendário. No celular, um mês só.
  const oneMonth = useMediaQuery('(max-width: 767px)')
  // No link compartilhado (o título é o nome do profissional), o período fica no painel dos filtros.
  const periodPanel = !!title && !setup
  const filtersContent = (sectionClassName: string) => (
    <section className={sectionClassName}>
      <h3 className="mb-2 text-xs font-semibold tracking-wide text-(--theme-text-500) uppercase">Período</h3>
      <PeriodPicker
        range={range}
        presets={RANGE_PRESETS}
        onChange={pickRange}
        months={oneMonth ? 1 : 2}
        className="flex h-9 w-full cursor-pointer items-center gap-2 rounded-lg px-3 text-sm font-medium text-(--theme-text-700) ring-1 ring-slate-200 outline-none hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-slate-400 [&>span]:min-w-0 [&>span]:flex-1 [&>span]:truncate [&>span]:text-left"
      />
    </section>
  )

  return (
    <main className="flex min-h-0 min-w-0 flex-1 flex-col">
      {/* Header: no meio, o título (no celular, à esquerda o logo). */}
      {/* À direita: agendar algo fora dos horários do cronograma (o popover abre embaixo do botão; só com profissionais e categorias que aceitam agendamentos) e os filtros. */}
      <PageHeader
        title={
          // O título é o período (com a setinha, abre os atalhos e o calendário); configurando ou sem profissionais, "Agenda".
          title ??
          (setup ? (
            'Agenda'
          ) : (
            <PeriodPicker
              variant="title"
              range={range}
              presets={RANGE_PRESETS}
              onChange={pickRange}
              months={oneMonth ? 1 : 2}
              className="-my-1 inline-flex max-w-full cursor-pointer items-center gap-1 rounded-lg px-2 py-1 align-middle outline-none hover:bg-slate-900/5 focus-visible:ring-2 focus-visible:ring-(--theme-accent) data-popup-open:bg-slate-900/5"
            />
          ))
        }
        start={headerStart}
        end={
          <div className="-mr-1 flex items-center gap-1">
            {!readOnly && onNewAppointment && !setup && (
              <TooltipButton
                data-new-appointment
                onClick={onNewAppointment}
                content="Novo agendamento"
                side="bottom"
                aria-label="Novo agendamento"
                aria-expanded={newAppointmentOpen}
                className={cn('btn-icon', newAppointmentOpen && 'bg-white text-(--theme-icon)')}
              >
                <Plus size={20} />
              </TooltipButton>
            )}
            {periodPanel && (
              // Filtros (só no link compartilhado, com o período): abre e fecha o painel (aberto, fica com o fundo branco).
              <TooltipButton
                onClick={filtersPanel.toggle}
                content={filtersPanel.shown ? 'Ocultar filtros' : 'Filtros'}
                side="bottom"
                aria-label="Filtros"
                aria-pressed={filtersPanel.shown}
                className={cn('btn-icon relative', filtersPanel.shown && 'bg-white text-(--theme-icon)')}
              >
                <SlidersHorizontal size={18} />
              </TooltipButton>
            )}
          </div>
        }
      />

      {/* A lista dos dias. */}
      <div className="flex min-h-0 flex-1 gap-3">
        <div
          className={cn(
            // A barra de filtros fica fixa em cima; só a lista dos dias rola (ver AgendaDays).
            'theme-neutral flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-(--theme-bg) shadow-[0_1px_3px_0_rgb(15_23_42/0.06),0_1px_2px_-1px_rgb(15_23_42/0.04)]',
            'rounded-xl',
          )}
        >
          {data.schedules.length === 0 ? (
            <NoSchedules onCreate={onCreateSchedule} />
          ) : (
            <AgendaDays
              data={data}
              range={range}
              active={active}
              onFilterChange={setFilter}
              view={view}
              onViewChange={setView}
              // Um dia só, com o período no título (que já mostra a data): a lista e a grade não repetem o dia.
              dayInTitle={!title && range.start === range.end}
              activeSlotKey={activeSlotKey}
              onOpenSlot={onOpenSlot}
              onSlotContextMenu={onSlotContextMenu}
              onSaveBookable={onSaveBookable}
              onManageCategories={onManageCategories}
              readOnly={readOnly}
            />
          )}
        </div>
        {/* Filtros (só no link compartilhado): o painel ao lado da agenda (em telas menores, o drawer). */}
        {periodPanel && (
          <SidePanel
            state={filtersPanel}
            mobile={oneMonth}
            label="Filtros"
            title="Filtros"
            side={
              <>
                <h2 className="sticky top-0 z-10 shrink-0 border-b border-(--theme-border-strong) bg-(--theme-bg) py-2 text-center text-sm font-semibold text-(--theme-text-900)">
                  Filtros
                </h2>
                {filtersContent('border-b border-(--theme-border) p-4 last:border-b-0')}
              </>
            }
            drawer={filtersContent('pb-5')}
          />
        )}
      </div>
    </main>
  )
}

/** Agenda sem nenhum profissional: o convite para criar o primeiro. */
function NoSchedules({ onCreate }: { onCreate?: () => void }) {
  return (
    <EmptyState
      icon={<NotebookPen size={24} />}
      title="Nenhum profissional ainda"
      text="A agenda mostra, dia a dia, os horários dos cronogramas dos profissionais. Adicione um profissional para começar."
      action={
        onCreate && (
          <button type="button" onClick={onCreate} className="btn btn-primary">
            <Plus size={16} /> Novo profissional
          </button>
        )
      }
    />
  )
}

/** Os horários do intervalo, dia a dia, com os filtros. Dias sem horário não aparecem. */
function AgendaDays({
  data,
  range,
  active,
  onFilterChange,
  view,
  onViewChange,
  dayInTitle,
  activeSlotKey,
  onOpenSlot,
  onSlotContextMenu,
  onSaveBookable,
  onManageCategories,
  readOnly,
}: {
  data: AppData
  range: DateRange
  /** Os filtros, só com os cronogramas e categorias que existem (e que aceitam agendamentos). */
  active: AgendaFilter
  view: AgendaView
  onViewChange: (view: AgendaView) => void
  /** O dia já está no título do header: a lista e a grade ficam sem o cabeçalho do dia. */
  dayInTitle: boolean
  activeSlotKey: string | null
  onFilterChange: (filter: AgendaFilter) => void
  onOpenSlot: (slot: DatedSlot) => void
  onSlotContextMenu?: (slot: DatedSlot, x: number, y: number) => void
  onSaveBookable: (categoryIds: string[]) => void
  onManageCategories: () => void
  readOnly: boolean
}) {
  const today = todayISO()
  const filtering = isFiltering(active)
  const days = agendaDays(data, range).map((d) => ({ ...d, slots: filterSlots(d.slots, active) }))
  const withSlots = days.filter((d) => d.slots.length > 0)
  const booked = (day: AgendaDay) => day.slots.filter((s) => s.appointment).length

  // Primeira vez: antes de tudo, quais categorias aceitam agendamentos (ocupa a área toda, sem filtros nem horários).
  // Sem nenhuma categoria, pede para criar (depois de criadas, vem a pergunta).
  // (Só para ver: nada disso; a agenda aparece como está.)
  if (!readOnly && data.categories.length === 0) return <NoCategories onCreate={onManageCategories} />
  // Também quando nenhuma aceita (todas desmarcadas em Configurações › Categorias): sem elas, não há horário livre.
  if (!readOnly && needsBookableChoice(data.categories))
    return <BookableSetup categories={data.categories} onSave={onSaveBookable} />

  return (
    <>
      {view === 'grid' ? (
        // Grade: um dia por vez, os horários à esquerda e os cronogramas (os do filtro) em cima.
        <AgendaGrid
          days={days}
          schedules={
            active.scheduleIds.length ? data.schedules.filter((s) => active.scheduleIds.includes(s.id)) : data.schedules
          }
          today={today}
          activeSlotKey={activeSlotKey}
          onOpenSlot={onOpenSlot}
          onSlotContextMenu={onSlotContextMenu}
          readOnly={readOnly}
          dayInTitle={dayInTitle}
        />
      ) : (
        /* Só a lista rola. */
        <div className={cn('min-h-0 flex-1 overflow-y-auto overscroll-contain', withSlots.length === 0 && 'flex')}>
          {withSlots.length === 0 ? (
            filtering ? (
              <EmptyState
                icon={<SearchX size={24} />}
                title="Nenhum horário com esses filtros"
                text="Nenhum horário nessas datas combina com os filtros marcados."
                action={
                  <button type="button" onClick={() => onFilterChange(NO_FILTER)} className="btn btn-secondary">
                    Limpar filtros
                  </button>
                }
              />
            ) : (
              <EmptyState
                icon={<CalendarX2 size={24} />}
                title="Nenhum horário nessas datas"
                text="Os horários vêm dos cronogramas dos profissionais. Escolha outro período ou monte os cronogramas."
              />
            )
          ) : (
            <ol>
              {withSlots.map((day, i) => (
                // Linha em cima de cada dia (menos o primeiro), como na grade.
                <li key={day.date} className={cn(i > 0 && 'border-t border-(--theme-border-strong)')}>
                  {/* Dia: fica no topo enquanto rola os horários dele (sem ele quando o título já mostra o dia). */}
                  {!dayInTitle && (
                    <h3 className="sticky top-0 z-10 flex items-center gap-2 border-b border-(--theme-border-strong) bg-(--theme-bg)/95 px-4 py-2 text-sm font-semibold text-(--theme-text-800) backdrop-blur">
                      <span className="min-w-0 truncate first-letter:uppercase">{formatDateLong(day.date)}</span>
                      {day.date === today && (
                        <span className="shrink-0 rounded-full bg-(--theme-accent) px-2 py-0.5 text-[11px] font-semibold text-white">
                          Hoje
                        </span>
                      )}
                      <span className="ml-auto shrink-0 text-xs font-normal whitespace-nowrap text-(--theme-text-500)">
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
                  <ul>
                    {day.slots.map((slot) => {
                      const { appointment } = slot
                      const time = formatRange(slot.startMinutes, slot.endMinutes)
                      const active = slotKey(slot) === activeSlotKey
                      // Onde: o local ou o link (sem o https://); sem nenhum preenchido, "Presencial" ou "Online".
                      const place = appointment?.mode
                        ? appointment.location?.replace(/^https?:\/\//, '') ||
                          (appointment.mode === 'online' ? 'Online' : 'Presencial')
                        : undefined
                      const row = (
                        <>
                          {/* Computador: o horário numa coluna e, ao lado, o cronograma (bolinha e nome). */}
                          <span className="w-24 shrink-0 text-(--theme-text-700) tabular-nums max-sm:hidden">
                            {time}
                          </span>
                          {/* Celular: a bolinha do cronograma e, ao lado, o horário com o nome embaixo. */}
                          {/* (Agendamento avulso sem cronograma: sem bolinha (o espaço fica) nem nome.) */}
                          {/* (Link compartilhado: sem bolinha nem nome, que já estão no header; no celular, só o horário.) */}
                          <span
                            className={cn(
                              'flex shrink-0 items-center gap-2 text-(--theme-text-700)',
                              readOnly ? 'w-24 sm:hidden' : 'w-32 sm:w-36',
                            )}
                          >
                            {readOnly ? null : slot.scheduleName ? (
                              <span
                                aria-hidden
                                className="grid size-7 shrink-0 place-items-center rounded-full bg-white text-[10px] font-semibold ring-1 ring-(--theme-border-strong)"
                              >
                                {initials(slot.scheduleName)}
                              </span>
                            ) : (
                              <span aria-hidden className="size-7 shrink-0 sm:hidden" />
                            )}
                            <span className="min-w-0">
                              <span className="block tabular-nums sm:hidden">{time}</span>
                              {slot.scheduleName && !readOnly && (
                                <span className="block truncate max-sm:text-(--theme-text-500)">
                                  {slot.scheduleName}
                                </span>
                              )}
                            </span>
                          </span>
                          {/* Cor da categoria (avulso sem categoria: cinza). */}
                          <span
                            aria-hidden
                            className="min-h-9 w-1 shrink-0 self-stretch rounded-full bg-(--theme-border-strong)"
                            style={slot.categoryColor ? { backgroundColor: slot.categoryColor } : undefined}
                          />
                          {appointment ? (
                            <span className="min-w-0 flex-1">
                              <span className="block truncate font-medium text-(--theme-text-900)">
                                {appointment.title}
                              </span>
                              {appointment.description && (
                                // A descrição inteira, com as quebras de linha que foram digitadas.
                                <span className="block break-words whitespace-pre-line text-(--theme-text-600)">
                                  {appointment.description}
                                </span>
                              )}
                              {/* Local (ou Online, com o link). Agendado, a categoria não aparece. */}
                              {place && (
                                <span className="flex min-w-0 items-center gap-1.5 text-(--theme-text-500)">
                                  {appointment.mode === 'presencial' && <MapPin size={16} className="shrink-0" />}
                                  {appointment.mode === 'online' && <Video size={16} className="shrink-0" />}
                                  <span className="truncate">{place}</span>
                                </span>
                              )}
                            </span>
                          ) : (
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-(--theme-text-500)">
                                Livre <span className="text-(--theme-text-400)">· {slot.categoryName}</span>
                              </span>
                              {slot.activityDescription && (
                                <span className="block truncate text-(--theme-text-400)">
                                  {slot.activityDescription}
                                </span>
                              )}
                            </span>
                          )}
                          {/* Livre: "Agendar" (no celular, só o +; no computador, o texto aparece no hover). */}
                          {!readOnly && (
                            <span
                              aria-hidden
                              className="flex w-7 shrink-0 items-center justify-end text-(--theme-text-400) group-hover:text-(--theme-accent) sm:w-20"
                            >
                              {!appointment && (
                                <>
                                  <span className="font-medium max-sm:hidden sm:invisible sm:group-hover:visible sm:group-focus-visible:visible">
                                    Agendar
                                  </span>
                                  <Plus size={16} className="ml-1 shrink-0 sm:hidden" />
                                </>
                              )}
                            </span>
                          )}
                        </>
                      )
                      return (
                        <li key={slotKey(slot)}>
                          {/*
                          O horário inteiro é um botão: livre, agenda; agendado, abre o agendamento. Só para ver (link
                          compartilhado): abre o horário num popover só para ver.
                        */}
                          <button
                            type="button"
                            data-slot-row={slotKey(slot)}
                            aria-expanded={active}
                            onClick={() => onOpenSlot(slot)}
                            // Botão direito: o menu de opções do horário (no celular, segurar o dedo não abre).
                            onContextMenu={(e) => {
                              if (readOnly || !onSlotContextMenu || lastPointerWasTouch()) return
                              e.preventDefault()
                              onSlotContextMenu(slot, e.clientX, e.clientY)
                            }}
                            aria-label={
                              appointment
                                ? [time, slot.scheduleName].filter(Boolean).join(', ') + `: ${appointment.title}`
                                : readOnly
                                  ? `${time}: livre (${slot.categoryName})`
                                  : `Agendar ${time} com ${slot.scheduleName} (${slot.categoryName})`
                            }
                            className={cn(
                              rowClass,
                              'cursor-pointer',
                              // Com o popover de agendamento aberto, a linha fica destacada.
                              active ? 'bg-slate-100' : 'hover:bg-slate-50 focus-visible:bg-slate-50',
                            )}
                          >
                            {row}
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
      <StatusTabs
        value={active.status}
        onChange={(status) => onFilterChange({ ...active, status })}
        filters={
          <>
            {!readOnly && data.schedules.length > 0 && (
              <FilterPopover
                icon={<Users size={16} />}
                label="Profissionais"
                count={active.scheduleIds.length}
                onClear={() => onFilterChange({ ...active, scheduleIds: [] })}
              >
                <ScheduleChecks
                  schedules={data.schedules}
                  value={active.scheduleIds}
                  onChange={(scheduleIds) => onFilterChange({ ...active, scheduleIds })}
                />
              </FilterPopover>
            )}
            {data.categories.some(isBookable) && (
              <FilterPopover
                icon={<Tags size={16} />}
                label="Categorias"
                count={active.categoryIds.length}
                onClear={() => onFilterChange({ ...active, categoryIds: [] })}
              >
                <CategoryChecks
                  categories={data.categories.filter(isBookable)}
                  value={active.categoryIds}
                  onChange={(categoryIds) => onFilterChange({ ...active, categoryIds })}
                />
              </FilterPopover>
            )}
          </>
        }
        view={view}
        onViewChange={onViewChange}
      />
    </>
  )
}

/** A situação (todos, livres ou agendados): as abas embaixo da agenda (ver StatusTabs). */
const STATUS_OPTIONS: { value: AgendaFilter['status']; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'free', label: 'Livres' },
  { value: 'booked', label: 'Agendados' },
]

/**
 * Rodapé da agenda: a situação (todos, livres ou agendados) como abas, iguais às dos cenários embaixo da grade do
 * cronograma (a aberta com a linha de destaque em cima e o nome em negrito).
 */
function StatusTabs({
  value,
  onChange,
  filters,
  view,
  onViewChange,
}: {
  value: AgendaFilter['status']
  /** À direita, antes do botão de lista ou grade: os filtros de profissionais e de categorias. */
  filters: ReactNode
  onChange: (status: AgendaFilter['status']) => void
  view: AgendaView
  /** À direita: um botão alterna entre lista e grade (mostra o ícone da outra visualização). */
  onViewChange: (view: AgendaView) => void
}) {
  const next = view === 'list' ? 'grid' : 'list'
  return (
    <div className="flex h-[38px] shrink-0 items-stretch border-t border-(--theme-border-strong) bg-white select-none print:hidden">
      <div role="tablist" aria-label="Situação" className="flex min-w-0 items-stretch overflow-x-auto">
        {STATUS_OPTIONS.map((o) => {
          const active = o.value === value
          return (
            <button
              key={o.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(o.value)}
              className={cn(
                '-mt-px flex shrink-0 cursor-pointer items-center border-t-2 border-r border-r-(--theme-border) px-3.5 py-2 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-(--theme-accent) focus-visible:ring-inset',
                active
                  ? 'border-t-(--theme-accent) font-medium text-(--theme-text-900)'
                  : 'border-t-transparent text-(--theme-text-500) hover:bg-slate-50 hover:text-(--theme-text-900)',
              )}
            >
              {o.label}
            </button>
          )
        })}
      </div>
      <div className="ml-auto flex shrink-0 items-center gap-0.5 pl-2">{filters}</div>
      <TooltipButton
        onClick={() => onViewChange(next)}
        content={next === 'grid' ? 'Ver em grade' : 'Ver em lista'}
        side="top"
        aria-label={next === 'grid' ? 'Ver em grade' : 'Ver em lista'}
        className="mr-1.5 ml-0.5 grid size-7 shrink-0 cursor-pointer place-items-center self-center rounded-md text-(--theme-text-500) outline-none hover:bg-slate-900/5 hover:text-(--theme-text-900) focus-visible:ring-2 focus-visible:ring-(--theme-accent)"
      >
        {next === 'grid' ? <LayoutGrid size={16} /> : <List size={16} />}
      </TooltipButton>
    </div>
  )
}

/** Linha de um horário na lista (um botão). */
const rowClass =
  'group flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-(--theme-accent) focus-visible:ring-inset'

/**
 * Configuração da agenda sem nenhuma categoria: ocupa a área toda, centralizada (como a pergunta das categorias que
 * aceitam agendamentos, que vem depois). "Criar categorias" abre Configurações › Categorias.
 */
function NoCategories({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="flex min-h-0 flex-1 overflow-y-auto">
      <EmptyState
        icon={<Tags size={24} />}
        title="Crie as categorias primeiro"
        text="Os horários da agenda vêm dos cronogramas dos profissionais, e cada atividade tem uma categoria (ex.: Atendimento, Reunião). Depois de criar, escolha quais podem receber agendamentos."
        action={
          <button type="button" onClick={onCreate} className="btn btn-primary">
            Criar categorias
          </button>
        }
      />
    </div>
  )
}

/**
 * Quais categorias podem receber agendamentos: na primeira vez (nenhuma tem a escolha guardada) e sempre que nenhuma
 * aceita (todas desmarcadas), a mesma tela, no visual das telas vazias, no lugar dos filtros e dos horários. Todas
 * começam desmarcadas e tocar numa marca ou desmarca ("Salvar" só com pelo menos uma marcada). "Salvar" guarda a
 * escolha nas categorias (as desmarcadas deixam de aparecer como horários livres) e a agenda aparece.
 */
function BookableSetup({ categories, onSave }: { categories: Category[]; onSave: (categoryIds: string[]) => void }) {
  const [checked, setChecked] = useState<string[]>([])
  const toggle = (id: string) => setChecked((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))
  return (
    <div className="flex min-h-0 flex-1 overflow-y-auto">
      <EmptyState
        icon={<CalendarCheck size={24} />}
        wide
        title="Quais categorias podem receber agendamentos?"
        text="Só as atividades dessas categorias aparecem como horários livres na agenda."
        action={
          <>
            <div
              role="group"
              aria-label="Categorias que aceitam agendamentos"
              className="flex flex-wrap justify-center gap-2"
            >
              {categories.map((c) => {
                const on = checked.includes(c.id)
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(c.id)}
                    className={cn(
                      'inline-flex h-9 cursor-pointer items-center gap-2 rounded-full px-3.5 text-sm ring-1 transition outline-none focus-visible:ring-2 focus-visible:ring-(--theme-accent)',
                      on
                        ? 'font-medium text-(--theme-text-900) ring-(--theme-border-strong)'
                        : 'text-(--theme-text-500) ring-(--theme-border) hover:bg-slate-50',
                    )}
                  >
                    <span
                      aria-hidden
                      className={cn('size-2.5 shrink-0 rounded-full transition-opacity', !on && 'opacity-40')}
                      style={{ backgroundColor: c.color }}
                    />
                    <span>{c.name}</span>
                    {on && <Check size={14} className="-mr-0.5 shrink-0 text-(--theme-accent)" />}
                  </button>
                )
              })}
            </div>
            <div className="mt-8 flex justify-center">
              <button
                type="button"
                disabled={checked.length === 0}
                onClick={() => onSave(checked)}
                className="btn btn-primary"
              >
                Salvar
              </button>
            </div>
          </>
        }
      />
    </div>
  )
}
