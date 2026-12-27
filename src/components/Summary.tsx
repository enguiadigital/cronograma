import { Tabs } from '@base-ui/react/tabs'
import { minutesByCategory } from '../lib/operations'
import { DAYS, formatDuration } from '../lib/time'
import type { Activity, Category, DayIndex } from '../types'

type Props = {
  /** Atividades do cenário aberto. */
  activities: Activity[]
  categories: Category[]
  /** Dias da grade (o resumo por dia mostra todos, mesmo os vazios). */
  days: DayIndex[]
}

/** Abas sutis: só o texto, a ativa mais escura e com um traço embaixo. */
const tabClass =
  '-mb-px cursor-pointer border-b-2 border-transparent pb-2 text-xs font-medium text-(--theme-text-500) outline-none transition-colors hover:text-(--theme-text-900) focus-visible:text-(--theme-text-900) data-active:border-(--theme-text-900) data-active:text-(--theme-text-900)'

/**
 * Detalhes do cenário aberto: total de horas e quantidade de atividades e, em abas, as horas **por categoria** ou,
 * **por dia**, quantas atividades e quantas horas (barra nas cores das categorias, proporcional ao dia mais cheio).
 */
export function Summary({ activities, categories, days }: Props) {
  const totals = minutesByCategory(activities)
  const activityCount = activities.length
  const total = [...totals.values()].reduce((a, b) => a + b, 0)
  const rows = categories
    .map((c) => ({ category: c, minutes: totals.get(c.id) ?? 0 }))
    .filter((r) => r.minutes > 0)
    .sort((a, b) => b.minutes - a.minutes)
  const color = new Map(categories.map((c) => [c.id, c.color]))
  const byDay = [...days]
    .sort((a, b) => a - b)
    .map((day) => {
      const own = activities.filter((a) => a.day === day)
      const perCategory = minutesByCategory(own)
      return {
        day,
        count: own.length,
        minutes: [...perCategory.values()].reduce((a, b) => a + b, 0),
        // Na ordem das categorias por horas (a mesma da aba "Por categoria").
        segments: rows.flatMap(({ category }) => {
          const m = perCategory.get(category.id)
          return m ? [{ id: category.id, minutes: m, color: color.get(category.id)! }] : []
        }),
      }
    })
  const busiest = Math.max(...byDay.map((d) => d.minutes), 1)

  if (rows.length === 0) {
    return (
      <p className="text-sm text-(--theme-text-500)">Nenhuma atividade ainda. Clique e arraste na grade para criar.</p>
    )
  }

  return (
    <div>
      <dl className="mb-5 grid grid-cols-2 gap-3">
        <div>
          <dt className="text-xs text-(--theme-text-500)">Horas</dt>
          <dd className="text-xl font-semibold tabular-nums text-(--theme-text-900)">{formatDuration(total)}</dd>
        </div>
        <div>
          <dt className="text-xs text-(--theme-text-500)">Atividades</dt>
          <dd className="text-xl font-semibold tabular-nums text-(--theme-text-900)">{activityCount}</dd>
        </div>
      </dl>
      <Tabs.Root defaultValue="categories">
        <Tabs.List aria-label="Resumo" className="mb-4 flex gap-4 border-b border-(--theme-border)">
          <Tabs.Tab value="categories" className={tabClass}>
            Por categoria
          </Tabs.Tab>
          <Tabs.Tab value="days" className={tabClass}>
            Por dia
          </Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="categories" className="outline-none">
          <ul className="space-y-3">
            {rows.map(({ category, minutes }) => (
              <li key={category.id}>
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="flex min-w-0 items-center gap-2 text-(--theme-text-700)">
                    <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: category.color }} />
                    <span className="truncate">{category.name}</span>
                  </span>
                  <span className="shrink-0 font-medium tabular-nums text-(--theme-text-900)">
                    {formatDuration(minutes)}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${(minutes / total) * 100}%`, backgroundColor: category.color }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </Tabs.Panel>
        <Tabs.Panel value="days" className="outline-none">
          <ul className="space-y-3">
            {byDay.map(({ day, count, minutes, segments }) => (
              <li key={day}>
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="truncate text-(--theme-text-700)">{DAYS[day]}</span>
                  <span className="shrink-0 tabular-nums">
                    {count === 0 ? (
                      <span className="text-(--theme-text-400)">—</span>
                    ) : (
                      <>
                        <span className="text-xs text-(--theme-text-500)">
                          {count} {count === 1 ? 'atividade' : 'atividades'} ·{' '}
                        </span>
                        <span className="font-medium text-(--theme-text-900)">{formatDuration(minutes)}</span>
                      </>
                    )}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                  <div className="flex h-full gap-px" style={{ width: `${(minutes / busiest) * 100}%` }}>
                    {segments.map((seg) => (
                      <div
                        key={seg.id}
                        className="h-full first:rounded-l-full last:rounded-r-full"
                        style={{ flexGrow: seg.minutes, backgroundColor: seg.color }}
                      />
                    ))}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </Tabs.Panel>
      </Tabs.Root>
    </div>
  )
}
