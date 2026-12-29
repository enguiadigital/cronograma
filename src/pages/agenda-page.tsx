import { Popover as BasePopover } from '@base-ui/react/popover'
import { CalendarCheck, Check, ChevronDown, MapPin, NotebookPen, Plus, Tags, Video } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { loadAgendaPrefs, saveAgendaPrefs } from '../data/schedule-repository'
import type { AgendaDay, AgendaFilter, AgendaPeriod, DateRange, DatedSlot } from '../lib/agenda'
import {
  NO_FILTER,
  agendaDays,
  bookableUnset,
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
import type { AppData, Category, Schedule } from '../types'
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
  /** Botão "Novo agendamento" (à direita do header): agendamento avulso, fora dos horários do cronograma. */
  onNewAppointment: () => void
  /** O formulário do agendamento avulso novo está aberto (o botão fica marcado). */
  newAppointmentOpen: boolean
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
  /** Sem o header "Agenda" (o link compartilhado tem o próprio, em cima da agenda e da grade). */
  hideHeader?: boolean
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
 * período — por padrão, a semana de hoje. Na barra de filtros: o período (hoje, semana ou escolher período),
 * os botões de cronograma e de categoria; no meio, os horários; no rodapé, as abas todos/livres/agendados.
 * Clicar num horário agenda (ou abre o agendamento).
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
  hideHeader = false,
  onCreateSchedule,
}: Props) {
  const today = todayISO()
  // Período, datas escolhidas e filtros ficam salvos (voltam como estavam).
  const [saved] = useState(() => (readOnly ? parseAgendaPrefs(null) : loadAgendaPrefs()))
  const [period, setPeriod] = useState<AgendaPeriod>(saved.period)
  const [customRange, setCustomRange] = useState<DateRange>(() => saved.customRange ?? weekOf(today))
  const range = period === 'custom' ? customRange : PERIOD_OPTIONS.find((o) => o.value === period)!.range(today)
  const [filter, setFilter] = useState<AgendaFilter>(saved.filter)
  useEffect(() => {
    if (!readOnly) saveAgendaPrefs({ period, customRange: period === 'custom' ? customRange : null, filter })
  }, [period, customRange, filter, readOnly])

  // Datas escolhidas: se forem as de hoje ou as da semana, marca essa opção.
  const pickRange = (r: DateRange) => {
    const preset = PERIOD_OPTIONS.find((o) => sameRange(o.range(today), r))
    if (preset) return setPeriod(preset.value)
    setCustomRange(r)
    setPeriod('custom')
  }

  // Período (no começo da barra de filtros): atalhos (hoje, amanhã, esta semana…) e o calendário. No celular, um mês só.
  const oneMonth = useMediaQuery('(max-width: 767px)')
  const dateControls = (
    <PeriodPicker
      range={range}
      presets={RANGE_PRESETS}
      onChange={pickRange}
      months={oneMonth ? 1 : 2}
      className={chipClass(false)}
    />
  )

  return (
    <main className="flex min-h-0 min-w-0 flex-1 flex-col">
      {/* Header: no meio, "Agenda" (no celular, à esquerda o logo). */}
      {/* À direita: agendar algo fora dos horários do cronograma (o popover abre embaixo do botão). */}
      {!hideHeader && (
        <PageHeader
          title="Agenda"
          start={headerStart}
          end={
            !readOnly && (
              <TooltipButton
                data-new-appointment
                onClick={onNewAppointment}
                content="Novo agendamento"
                side="bottom"
                aria-label="Novo agendamento"
                aria-expanded={newAppointmentOpen}
                className={cn('btn-icon -mr-1', newAppointmentOpen && 'bg-white text-(--theme-icon)')}
              >
                <Plus size={20} />
              </TooltipButton>
            )
          }
        />
      )}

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
            <EmptyState onCreate={onCreateSchedule} />
          ) : (
            <AgendaDays
              data={data}
              range={range}
              dateControls={dateControls}
              filter={filter}
              onFilterChange={setFilter}
              activeSlotKey={activeSlotKey}
              onOpenSlot={onOpenSlot}
              onSlotContextMenu={onSlotContextMenu}
              onSaveBookable={onSaveBookable}
              onManageCategories={onManageCategories}
              readOnly={readOnly}
            />
          )}
        </div>
      </div>
    </main>
  )
}

function EmptyState({ onCreate }: { onCreate?: () => void }) {
  return (
    <div className="grid flex-1 place-items-center p-10 text-center">
      <div className="max-w-sm">
        <span className="mx-auto grid size-12 place-items-center rounded-full bg-slate-100 text-(--theme-icon)">
          <NotebookPen size={22} />
        </span>
        <p className="mt-4 font-medium text-(--theme-text-900)">Nenhum cronograma ainda</p>
        <p className="mt-1 text-sm text-(--theme-text-500)">
          A agenda mostra, dia a dia, os horários das atividades dos cronogramas. Crie um cronograma para começar.
        </p>
        {onCreate && (
          <button type="button" onClick={onCreate} className="btn btn-primary mt-5">
            <Plus size={16} /> Novo cronograma
          </button>
        )}
      </div>
    </div>
  )
}

/** Os horários do intervalo, dia a dia, com os filtros. Dias sem horário não aparecem. */
function AgendaDays({
  data,
  range,
  dateControls,
  filter,
  onFilterChange,
  activeSlotKey,
  onOpenSlot,
  onSlotContextMenu,
  onSaveBookable,
  onManageCategories,
  readOnly,
}: {
  data: AppData
  range: DateRange
  dateControls: ReactNode
  filter: AgendaFilter
  activeSlotKey: string | null
  onFilterChange: (filter: AgendaFilter) => void
  onOpenSlot: (slot: DatedSlot) => void
  onSlotContextMenu?: (slot: DatedSlot, x: number, y: number) => void
  onSaveBookable: (categoryIds: string[]) => void
  onManageCategories: () => void
  readOnly: boolean
}) {
  const today = todayISO()
  // Só as categorias que aceitam agendamentos entram no filtro.
  const bookable = data.categories.filter(isBookable)
  // Cronogramas e categorias que não existem mais (excluídos) ou que não aceitam agendamentos não filtram.
  const active: AgendaFilter = {
    ...filter,
    scheduleIds: filter.scheduleIds.filter((id) => data.schedules.some((s) => s.id === id)),
    categoryIds: filter.categoryIds.filter((id) => bookable.some((c) => c.id === id)),
  }
  const filtering = isFiltering(active)
  const days = agendaDays(data, range).map((d) => ({ ...d, slots: filterSlots(d.slots, active) }))
  const withSlots = days.filter((d) => d.slots.length > 0)
  const booked = (day: AgendaDay) => day.slots.filter((s) => s.appointment).length

  // Primeira vez: antes de tudo, quais categorias aceitam agendamentos (ocupa a área toda, sem filtros nem horários).
  // Sem nenhuma categoria, pede para criar (depois de criadas, vem a pergunta).
  // (Só para ver: nada disso; a agenda aparece como está.)
  if (!readOnly && data.categories.length === 0) return <NoCategories onCreate={onManageCategories} />
  if (!readOnly && bookableUnset(data.categories))
    return <BookableSetup categories={data.categories} onSave={onSaveBookable} onManage={onManageCategories} />

  return (
    <>
      {/* Barra (fixa): período, cronograma e categoria (nenhum marcado = todos). Livres/agendados ficam no rodapé. */}
      <AgendaFilters
        leading={dateControls}
        schedules={readOnly ? [] : data.schedules}
        categories={bookable}
        filter={active}
        onChange={onFilterChange}
      />

      {/* Só a lista rola; a barra acima fica fixa. */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {withSlots.length === 0 ? (
          <div className="px-4 py-10 text-center text-sm text-(--theme-text-500)">
            <p>
              {filtering
                ? 'Nenhum horário com esses filtros nessas datas.'
                : 'Nenhum horário nessas datas. Os horários vêm das atividades dos cronogramas.'}
            </p>
            {filtering && (
              <button type="button" onClick={() => onFilterChange(NO_FILTER)} className="btn btn-secondary btn-sm mt-3">
                Limpar filtros
              </button>
            )}
          </div>
        ) : (
          // Espaço entre os dias; embaixo do nome do dia, a linha mais clara (a da meia hora na grade).
          <ol className="space-y-4 pt-2 pb-4">
            {withSlots.map((day) => (
              <li key={day.date}>
                {/* Dia: fica no topo enquanto rola os horários dele. */}
                <h3 className="sticky top-0 z-10 flex items-center gap-2 border-b border-(--theme-border-soft) bg-(--theme-bg)/95 px-4 py-2 text-sm font-semibold text-(--theme-text-800) backdrop-blur">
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
                        <span className="w-24 shrink-0 text-(--theme-text-700) tabular-nums max-sm:hidden">{time}</span>
                        {/* Celular: a bolinha do cronograma e, ao lado, o horário com o nome embaixo. */}
                        {/* (Agendamento avulso sem cronograma: sem bolinha (o espaço fica) nem nome.) */}
                        <span className="flex w-32 shrink-0 items-center gap-2 text-(--theme-text-700) sm:w-36">
                          {slot.scheduleName ? (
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
                            {slot.scheduleName && (
                              <span className="block truncate max-sm:text-(--theme-text-500)">{slot.scheduleName}</span>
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
                              <span className="block truncate text-(--theme-text-400)">{slot.activityDescription}</span>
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
                        {/* O horário inteiro é um botão: livre, agenda; agendado, abre o agendamento. */}
                        {readOnly ? (
                          // Só para ver: a linha não é clicável.
                          <div className={rowClass}>{row}</div>
                        ) : (
                          <button
                            type="button"
                            data-slot-row={slotKey(slot)}
                            aria-expanded={active}
                            onClick={() => onOpenSlot(slot)}
                            // Botão direito: o menu de opções do horário (no celular, segurar o dedo não abre).
                            onContextMenu={(e) => {
                              if (!onSlotContextMenu || lastPointerWasTouch()) return
                              e.preventDefault()
                              onSlotContextMenu(slot, e.clientX, e.clientY)
                            }}
                            aria-label={
                              appointment
                                ? [time, slot.scheduleName].filter(Boolean).join(', ') + `: ${appointment.title}`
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
                        )}
                      </li>
                    )
                  })}
                </ul>
              </li>
            ))}
          </ol>
        )}
      </div>

      {/* Rodapé (fixo), como as abas dos cenários na grade: todos, livres ou agendados. */}
      <StatusTabs value={active.status} onChange={(status) => onFilterChange({ ...active, status })} />
    </>
  )
}

/** Linha de um horário na lista (botão; só para ver, um div). */
const rowClass =
  'group flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-(--theme-accent) focus-visible:ring-inset'

const chipClass = (active: boolean) =>
  cn(
    'flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[13px] font-medium whitespace-nowrap ring-1 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-offset-1',
    active
      ? 'bg-(--theme-accent) text-white ring-(--theme-accent) focus-visible:ring-(--theme-accent)'
      : 'text-(--theme-text-700) ring-slate-200 hover:bg-slate-50 focus-visible:ring-slate-400',
  )

const STATUS_OPTIONS: { value: AgendaFilter['status']; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'free', label: 'Livres' },
  { value: 'booked', label: 'Agendados' },
]

/**
 * Rodapé da agenda: a situação (todos, livres ou agendados) em abas, no mesmo visual das abas dos cenários embaixo da
 * grade (fundo branco; a escolhida com a linha de destaque em cima e o texto em negrito).
 */
function StatusTabs({
  value,
  onChange,
}: {
  value: AgendaFilter['status']
  onChange: (status: AgendaFilter['status']) => void
}) {
  return (
    <div className="flex h-[38px] shrink-0 items-stretch border-t border-(--theme-border-strong) bg-white select-none print:hidden">
      <div role="tablist" aria-label="Situação" className="flex min-w-0 items-stretch overflow-x-auto">
        {STATUS_OPTIONS.map((o) => {
          const selected = o.value === value
          return (
            <button
              key={o.value}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => onChange(o.value)}
              className={cn(
                '-mt-px flex shrink-0 cursor-pointer items-center border-t-2 border-r border-r-(--theme-border) px-3.5 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-(--theme-accent) focus-visible:ring-inset',
                selected
                  ? 'border-t-(--theme-accent) font-medium text-(--theme-text-900)'
                  : 'border-t-transparent text-(--theme-text-500) hover:bg-slate-50 hover:text-(--theme-text-900)',
              )}
            >
              {o.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/**
 * Barra de filtros da agenda, tudo à esquerda e no mesmo formato de botão: o período e os de cronograma e de categoria
 * (nenhum marcado = todos). No celular, rola na horizontal. A situação (todos, livres ou agendados) fica no rodapé.
 */
function AgendaFilters({
  leading,
  schedules,
  categories,
  filter,
  onChange,
}: {
  /** No começo da barra (as datas). */
  leading: ReactNode
  schedules: Schedule[]
  categories: Category[]
  filter: AgendaFilter
  onChange: (filter: AgendaFilter) => void
}) {
  return (
    <div
      role="group"
      aria-label="Filtros"
      className="flex shrink-0 items-center gap-2 overflow-x-auto border-b border-(--theme-border) px-3 py-2.5 [scrollbar-width:none]"
    >
      {leading}
      {/* Tudo à esquerda, no mesmo formato: cronograma e categoria. */}
      {schedules.length > 0 && (
        <FilterButton
          label="Cronograma"
          pluralLabel="Cronogramas"
          options={schedules.map((s) => ({
            id: s.id,
            name: s.name,
            mark: (
              <span
                aria-hidden
                className="grid size-6 shrink-0 place-items-center rounded-full bg-slate-100 text-[10px] font-semibold text-(--theme-text-600)"
              >
                {initials(s.name)}
              </span>
            ),
          }))}
          selected={filter.scheduleIds}
          onChange={(scheduleIds) => onChange({ ...filter, scheduleIds })}
        />
      )}
      {categories.length > 0 && (
        <FilterButton
          label="Categoria"
          pluralLabel="Categorias"
          options={categories.map((c) => ({
            id: c.id,
            name: c.name,
            mark: <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: c.color }} />,
          }))}
          selected={filter.categoryIds}
          onChange={(categoryIds) => onChange({ ...filter, categoryIds })}
        />
      )}
    </div>
  )
}

/** Um item marcável da lista do botão de filtros. */
function CheckRow({ checked, onClick, children }: { checked: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={onClick}
      className="flex h-9 w-full cursor-pointer items-center gap-2.5 rounded-lg px-2 text-left text-sm text-(--theme-text-800) outline-none hover:bg-slate-100 focus-visible:bg-slate-100"
    >
      <span
        aria-hidden
        className={cn(
          'grid size-4 shrink-0 place-items-center rounded border transition-colors',
          checked ? 'border-(--theme-accent) bg-(--theme-accent) text-white' : 'border-slate-300 bg-white',
        )}
      >
        {checked && <Check size={12} strokeWidth={3} />}
      </span>
      {children}
    </button>
  )
}

/**
 * Botão de filtro (cronograma ou categoria): abre a lista para marcar (nenhum marcado = todos). Com um marcado, o botão
 * mostra o nome; com vários, quantos — e fica destacado.
 */
function FilterButton({
  label,
  pluralLabel,
  options,
  selected,
  onChange,
}: {
  label: string
  pluralLabel: string
  options: { id: string; name: string; mark: ReactNode }[]
  selected: string[]
  onChange: (ids: string[]) => void
}) {
  const count = selected.length
  const text =
    count === 0
      ? label
      : count === 1
        ? (options.find((o) => o.id === selected[0])?.name ?? label)
        : `${pluralLabel} · ${count}`
  return (
    <BasePopover.Root>
      <BasePopover.Trigger
        aria-label={count ? `${pluralLabel}: ${count} marcados` : `Filtrar por ${label.toLowerCase()}`}
        className={cn(chipClass(count > 0), 'pr-2 data-popup-open:ring-2')}
      >
        <span className="max-w-40 truncate">{text}</span>
        <ChevronDown size={14} className="shrink-0 opacity-70" />
      </BasePopover.Trigger>
      <BasePopover.Portal>
        <BasePopover.Positioner
          side="bottom"
          align="start"
          sideOffset={6}
          collisionPadding={8}
          className="z-60 outline-none"
        >
          <BasePopover.Popup className="theme-neutral max-h-(--available-height) w-60 origin-(--transform-origin) overflow-y-auto rounded-xl border border-(--theme-border) bg-white p-1.5 shadow-lg outline-none transition-[scale,opacity] duration-100 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
            <div role="group" aria-label={pluralLabel}>
              {options.map((o) => (
                <CheckRow
                  key={o.id}
                  checked={selected.includes(o.id)}
                  onClick={() =>
                    onChange(selected.includes(o.id) ? selected.filter((x) => x !== o.id) : [...selected, o.id])
                  }
                >
                  {o.mark}
                  <span className="truncate">{o.name}</span>
                </CheckRow>
              ))}
            </div>
            {count > 0 && (
              <div className="mt-1.5 border-t border-(--theme-border) pt-1.5">
                <button
                  type="button"
                  onClick={() => onChange([])}
                  className="flex h-9 w-full cursor-pointer items-center rounded-lg px-2 text-sm text-(--theme-text-600) outline-none hover:bg-slate-100 hover:text-(--theme-text-900) focus-visible:bg-slate-100"
                >
                  Desmarcar todos
                </button>
              </div>
            )}
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  )
}

/**
 * Configuração da agenda sem nenhuma categoria: ocupa a área toda, centralizada (como a pergunta das categorias que
 * aceitam agendamentos, que vem depois). "Criar categorias" abre Configurações › Categorias.
 */
function NoCategories({ onCreate }: { onCreate: () => void }) {
  return (
    <section
      aria-labelledby="no-categories-title"
      className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto px-6 py-10 text-center"
    >
      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-slate-100 text-(--theme-icon)">
        <Tags size={22} />
      </span>
      <h3 id="no-categories-title" className="mt-4 text-lg font-semibold text-balance text-(--theme-text-900)">
        Crie as categorias primeiro
      </h3>
      <p className="mt-1.5 max-w-md text-sm text-pretty text-(--theme-text-600)">
        Os horários da agenda vêm das atividades dos cronogramas, e cada atividade tem uma categoria (ex.: Atendimento,
        Reunião). Depois de criar, escolha quais podem receber agendamentos.
      </p>
      <button type="button" onClick={onCreate} className="btn btn-primary mt-6">
        Criar categorias
      </button>
    </section>
  )
}

/**
 * Configuração da agenda, na primeira vez (enquanto nenhuma categoria tem a escolha guardada): ocupa a área toda,
 * centralizada, no lugar dos filtros e dos horários. Pergunta quais categorias podem receber agendamentos; todas
 * começam desmarcadas e tocar numa marca ou desmarca ("Salvar" só com pelo menos uma marcada). "Salvar" guarda a escolha nas categorias (as desmarcadas deixam de
 * aparecer como horários livres) e a agenda aparece. "Gerenciar categorias" abre Configurações › Categorias.
 */
function BookableSetup({
  categories,
  onSave,
  onManage,
}: {
  categories: Category[]
  onSave: (categoryIds: string[]) => void
  onManage: () => void
}) {
  const [checked, setChecked] = useState<string[]>([])
  const toggle = (id: string) => setChecked((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))
  return (
    <section
      aria-labelledby="bookable-setup-title"
      className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto px-6 py-10 text-center"
    >
      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-slate-100 text-(--theme-icon)">
        <CalendarCheck size={22} />
      </span>
      <h3 id="bookable-setup-title" className="mt-4 text-lg font-semibold text-balance text-(--theme-text-900)">
        Quais categorias podem receber agendamentos?
      </h3>
      <div
        role="group"
        aria-label="Categorias que aceitam agendamentos"
        className="mt-6 flex max-w-lg flex-wrap justify-center gap-2"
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
      <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
        <button type="button" onClick={onManage} className="btn btn-secondary">
          <Tags size={16} aria-hidden /> Gerenciar categorias
        </button>
        <button
          type="button"
          disabled={checked.length === 0}
          onClick={() => onSave(checked)}
          className="btn btn-primary"
        >
          Salvar
        </button>
      </div>
    </section>
  )
}
