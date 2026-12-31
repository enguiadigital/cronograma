import { Popover as BasePopover } from '@base-ui/react/popover'
import { CalendarDays, Check, ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { formatDateRange, sameRange } from '../lib/agenda'
import type { DateRange } from '../lib/agenda'
import { formatDateLong, formatDateShort, fromISODate, toISODate, todayISO } from '../lib/dates'
import { cn } from '../lib/misc'
import { DateRangePicker } from './ui/date-picker'
import type { DateRangeValue } from './ui/date-picker'

export type PeriodPreset = { label: string; range: (today: string) => DateRange }

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

const toValue = (r: DateRange): DateRangeValue => ({ from: fromISODate(r.start), to: fromISODate(r.end) })

/**
 * Período da agenda, no padrão do app: um botão como os outros da barra de filtros (o nome do atalho escolhido, ou as
 * datas) que abre um painel com os atalhos à esquerda — tocar num já aplica — e, ao lado, o calendário (o do
 * baseui-cn) para marcar início e fim, que só vale ao tocar em "Aplicar". No celular, os atalhos ficam numa faixa em
 * cima e o calendário mostra um mês. Como título (`variant="title"`, no header da agenda): só o nome em negrito e a
 * setinha, sem o ícone do calendário, e o painel abre centralizado embaixo; um dia só mostra também a data ("Hoje, 31 de
 * dez."; fora de hoje, amanhã e ontem, o dia da semana: "Quarta-feira, 24 de dezembro").
 */
export function PeriodPicker({
  range,
  presets,
  onChange,
  months,
  className,
  variant = 'field',
}: {
  range: DateRange
  presets: PeriodPreset[]
  onChange: (range: DateRange) => void
  /** Meses lado a lado no calendário. */
  months: number
  /** Classes do botão (ex.: o estilo dos botões da barra). */
  className?: string
  variant?: 'field' | 'title'
}) {
  const title = variant === 'title'
  const today = todayISO()
  const [open, setOpen] = useState(false)
  // Datas marcadas no calendário (ainda não aplicadas); ao abrir, as da tela.
  const [draft, setDraft] = useState<DateRangeValue | undefined>(() => toValue(range))
  const current = presets.find((p) => sameRange(p.range(today), range))
  const label =
    title && range.start === range.end
      ? current
        ? `${current.label}, ${formatDateShort(range.start)}`
        : capitalize(formatDateLong(range.start))
      : (current?.label ?? formatDateRange(range))
  const complete = !!draft?.from && !!draft.to
  const draftRange = complete ? { start: toISODate(draft.from!), end: toISODate(draft.to!) } : null

  const openChange = (next: boolean) => {
    if (next) setDraft(toValue(range))
    setOpen(next)
  }
  const apply = (r: DateRange) => {
    onChange(r)
    setOpen(false)
  }

  return (
    <BasePopover.Root open={open} onOpenChange={openChange}>
      <BasePopover.Trigger
        aria-label={`Período: ${label}`}
        className={cn(className, !title && 'pr-2 data-popup-open:ring-2')}
      >
        {!title && <CalendarDays size={14} className="shrink-0 text-(--theme-icon)" />}
        <span aria-live="polite" className={cn(title && 'min-w-0 truncate')}>
          {label}
        </span>
        <ChevronDown size={title ? 16 : 14} className="shrink-0 opacity-70" />
      </BasePopover.Trigger>
      <BasePopover.Portal>
        <BasePopover.Positioner
          side="bottom"
          align={title ? 'center' : 'start'}
          sideOffset={6}
          collisionPadding={8}
          className="z-60 outline-none"
        >
          {/* `rdp-popover`: o calendário perde a própria moldura (borda e sombra) dentro do painel. */}
          <BasePopover.Popup className="theme-neutral rdp-popover flex max-w-(--available-width) origin-(--transform-origin) flex-col overflow-hidden rounded-xl border border-(--theme-border) bg-white shadow-lg outline-none transition-[scale,opacity] duration-100 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 md:flex-row">
            {/* Atalhos: tocar num aplica e fecha. */}
            <div
              role="group"
              aria-label="Atalhos"
              className="flex shrink-0 gap-0.5 overflow-x-auto border-b border-(--theme-border) p-1.5 [scrollbar-width:none] md:w-44 md:flex-col md:border-r md:border-b-0"
            >
              {presets.map((p) => {
                const r = p.range(today)
                const selected = sameRange(r, range)
                return (
                  <button
                    key={p.label}
                    type="button"
                    aria-current={selected || undefined}
                    onClick={() => apply(r)}
                    className={cn(
                      'flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-lg px-2 text-left text-sm whitespace-nowrap outline-none hover:bg-slate-100 focus-visible:bg-slate-100',
                      selected ? 'font-medium text-(--theme-text-900)' : 'text-(--theme-text-700)',
                    )}
                  >
                    <span className="flex-1">{p.label}</span>
                    <Check
                      size={14}
                      className={cn('shrink-0 text-(--theme-accent) max-md:hidden', !selected && 'invisible')}
                    />
                  </button>
                )
              })}
            </div>
            {/* Calendário (marca início e fim) e, embaixo, as datas marcadas com Cancelar e Aplicar. */}
            <div className="flex min-w-0 flex-col">
              <div className="overflow-x-auto">
                <DateRangePicker
                  value={draft}
                  onValueChange={setDraft}
                  numberOfMonths={months}
                  size="sm"
                  calendarProps={{ weekStartsOn: 1 }}
                />
              </div>
              <div className="flex items-center gap-2 border-t border-(--theme-border) px-3 py-2.5">
                <span className="min-w-0 flex-1 truncate text-xs text-(--theme-text-500)">
                  {draftRange ? formatDateRange(draftRange) : draft?.from ? 'Escolha o fim' : 'Escolha o início'}
                </span>
                <button type="button" onClick={() => setOpen(false)} className="btn btn-secondary btn-sm">
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={!draftRange}
                  onClick={() => draftRange && apply(draftRange)}
                  className="btn btn-primary btn-sm"
                >
                  Aplicar
                </button>
              </div>
            </div>
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  )
}
