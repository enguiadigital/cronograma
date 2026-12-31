import { Popover as BasePopover } from '@base-ui/react/popover'
import { Check } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn, initials } from '../lib/misc'
import type { Category, Schedule } from '../types'
import { TooltipButton } from './tooltip'

/**
 * Filtro do rodapé da agenda (profissionais ou categorias): um ícone que abre, acima dele, a lista para marcar
 * (nenhum marcado = todos). Com algum marcado, o ícone fica destacado com um ponto; "Todos", no topo, desmarca.
 */
export function FilterPopover({
  icon,
  label,
  count,
  onClear,
  children,
}: {
  icon: ReactNode
  /** Nome do filtro (título da lista e dica do botão). */
  label: string
  /** Quantos estão marcados. */
  count: number
  onClear: () => void
  children: ReactNode
}) {
  return (
    <BasePopover.Root>
      <TooltipButton
        render={<BasePopover.Trigger />}
        content={label}
        side="top"
        aria-label={count ? `${label} (${count} marcados)` : label}
        className={cn(
          'relative grid size-7 shrink-0 cursor-pointer place-items-center self-center rounded-md outline-none hover:bg-slate-900/5 hover:text-(--theme-text-900) focus-visible:ring-2 focus-visible:ring-(--theme-accent) data-popup-open:bg-slate-900/10',
          count ? 'text-(--theme-accent)' : 'text-(--theme-text-500)',
        )}
      >
        {icon}
        {count > 0 && (
          <span
            aria-hidden
            className="absolute top-0.5 right-0.5 size-1.5 rounded-full bg-(--theme-accent) ring-2 ring-white"
          />
        )}
      </TooltipButton>
      <BasePopover.Portal>
        <BasePopover.Positioner
          side="top"
          align="end"
          sideOffset={6}
          collisionPadding={8}
          className="z-60 outline-none"
        >
          <BasePopover.Popup className="theme-neutral flex max-h-[min(24rem,var(--available-height))] w-64 max-w-(--available-width) origin-(--transform-origin) flex-col overflow-hidden rounded-xl border border-(--theme-border) bg-white shadow-lg outline-none transition-[scale,opacity] duration-100 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
            <div className="flex min-h-10 shrink-0 items-center justify-between gap-2 border-b border-(--theme-border) px-3">
              <BasePopover.Title className="text-xs font-semibold tracking-wide text-(--theme-text-500) uppercase">
                {label}
              </BasePopover.Title>
              {count > 0 && <ClearButton onClick={onClear} />}
            </div>
            <div role="group" aria-label={label} className="min-h-0 overflow-y-auto p-1.5">
              {children}
            </div>
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  )
}

const toggle = (ids: string[], id: string) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id])

/** A lista dos profissionais para marcar (com as iniciais, como nas bolinhas). */
export function ScheduleChecks({
  schedules,
  value,
  onChange,
}: {
  schedules: Schedule[]
  value: string[]
  onChange: (ids: string[]) => void
}) {
  return schedules.map((s) => (
    <CheckRow key={s.id} checked={value.includes(s.id)} onClick={() => onChange(toggle(value, s.id))}>
      <span
        aria-hidden
        className="grid size-6 shrink-0 place-items-center rounded-full bg-slate-100 text-[10px] font-semibold text-(--theme-text-600)"
      >
        {initials(s.name)}
      </span>
      <span className="truncate">{s.name}</span>
    </CheckRow>
  ))
}

/** A lista das categorias para marcar (com a cor de cada uma). */
export function CategoryChecks({
  categories,
  value,
  onChange,
}: {
  categories: Category[]
  value: string[]
  onChange: (ids: string[]) => void
}) {
  return categories.map((c) => (
    <CheckRow key={c.id} checked={value.includes(c.id)} onClick={() => onChange(toggle(value, c.id))}>
      <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: c.color }} />
      <span className="truncate">{c.name}</span>
    </CheckRow>
  ))
}

/** Desmarca todos (nenhum marcado = todos). */
function ClearButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="cursor-pointer rounded text-xs font-medium text-(--theme-accent) outline-none hover:underline focus-visible:ring-2 focus-visible:ring-(--theme-accent)"
    >
      Todos
    </button>
  )
}

/** Um item marcável da lista (cronograma ou categoria). */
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
