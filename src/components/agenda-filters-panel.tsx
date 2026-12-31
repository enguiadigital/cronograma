import { Check } from 'lucide-react'
import type { ReactNode } from 'react'
import type { AgendaFilter } from '../lib/agenda'
import { cn, initials } from '../lib/misc'
import type { Category, Schedule } from '../types'

type Props = {
  /** O seletor de período (atalhos e calendário). */
  period: ReactNode
  /** Cronogramas para filtrar (vazio: sem a seção, ex.: no link compartilhado, que tem um só). */
  schedules: Schedule[]
  /** Categorias que aceitam agendamentos. */
  categories: Category[]
  /** Os filtros, só com os cronogramas e categorias que existem. */
  filter: AgendaFilter
  onFilterChange: (filter: AgendaFilter) => void
  /** Classe de cada seção (no painel e no drawer o espaçamento é diferente). */
  sectionClassName?: string
}

/**
 * Filtros da agenda (o conteúdo do painel lateral, ou do drawer no celular): o período, os cronogramas e as categorias (nenhum marcado = todos).
 */
export function AgendaFiltersContent({
  period,
  schedules,
  categories,
  filter,
  onFilterChange,
  sectionClassName,
}: Props) {
  const toggle = (ids: string[], id: string) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id])
  // (A situação fica nas abas embaixo da agenda, não conta aqui.)
  const marked = filter.scheduleIds.length + filter.categoryIds.length
  return (
    <div className="flex flex-col">
      <Section title="Período" className={sectionClassName}>
        {period}
      </Section>

      {schedules.length > 0 && (
        <Section
          title="Profissionais"
          className={sectionClassName}
          action={
            filter.scheduleIds.length > 0 && (
              <ClearButton onClick={() => onFilterChange({ ...filter, scheduleIds: [] })} />
            )
          }
        >
          <div role="group" aria-label="Profissionais" className="-mx-2">
            {schedules.map((s) => (
              <CheckRow
                key={s.id}
                checked={filter.scheduleIds.includes(s.id)}
                onClick={() => onFilterChange({ ...filter, scheduleIds: toggle(filter.scheduleIds, s.id) })}
              >
                <span
                  aria-hidden
                  className="grid size-6 shrink-0 place-items-center rounded-full bg-slate-100 text-[10px] font-semibold text-(--theme-text-600)"
                >
                  {initials(s.name)}
                </span>
                <span className="truncate">{s.name}</span>
              </CheckRow>
            ))}
          </div>
        </Section>
      )}

      {categories.length > 0 && (
        <Section
          title="Categorias"
          className={sectionClassName}
          action={
            filter.categoryIds.length > 0 && (
              <ClearButton onClick={() => onFilterChange({ ...filter, categoryIds: [] })} />
            )
          }
        >
          <div role="group" aria-label="Categorias" className="-mx-2">
            {categories.map((c) => (
              <CheckRow
                key={c.id}
                checked={filter.categoryIds.includes(c.id)}
                onClick={() => onFilterChange({ ...filter, categoryIds: toggle(filter.categoryIds, c.id) })}
              >
                <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: c.color }} />
                <span className="truncate">{c.name}</span>
              </CheckRow>
            ))}
          </div>
        </Section>
      )}

      {marked > 0 && (
        <div className={sectionClassName}>
          <button
            type="button"
            onClick={() => onFilterChange({ ...filter, scheduleIds: [], categoryIds: [] })}
            className="btn btn-secondary btn-sm w-full"
          >
            Limpar filtros
          </button>
        </div>
      )}
    </div>
  )
}

/** Uma seção do painel: título (com uma ação à direita, ex.: "Todos") e o conteúdo. */
function Section({
  title,
  action,
  className,
  children,
}: {
  title: string
  action?: ReactNode
  className?: string
  children: ReactNode
}) {
  return (
    <section className={className}>
      <div className="mb-2 flex min-h-6 items-center justify-between gap-2">
        <h3 className="text-xs font-semibold tracking-wide text-(--theme-text-500) uppercase">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  )
}

/** Desmarca todos de uma seção (nenhum marcado = todos). */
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
