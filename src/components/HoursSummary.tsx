import { minutesByType } from '../lib/operations'
import { formatDuration } from '../lib/time'
import type { Activity, ActivityType } from '../types'

type Props = {
  agendaId: string
  activities: Activity[]
  activityTypes: ActivityType[]
}

/** Resumo da semana: total de horas, quantidade de atividades e horas por tipo de atividade. */
export function HoursSummary({ agendaId, activities, activityTypes }: Props) {
  const totals = minutesByType(activities, agendaId)
  const activityCount = activities.filter((s) => s.agendaId === agendaId).length
  const total = [...totals.values()].reduce((a, b) => a + b, 0)
  const rows = activityTypes
    .map((t) => ({ activityType: t, minutes: totals.get(t.id) ?? 0 }))
    .filter((r) => r.minutes > 0)
    .sort((a, b) => b.minutes - a.minutes)

  if (rows.length === 0) {
    return <p className="text-sm text-(--theme-text-500)">Nenhuma atividade ainda. Clique e arraste na grade para criar.</p>
  }

  return (
    <div>
      <dl className="mb-4 grid grid-cols-2 gap-3 border-b border-(--theme-border) pb-4">
        <div>
          <dt className="text-xs text-(--theme-text-500)">Horas</dt>
          <dd className="text-xl font-semibold tabular-nums text-(--theme-text-900)">{formatDuration(total)}</dd>
        </div>
        <div>
          <dt className="text-xs text-(--theme-text-500)">Atividades</dt>
          <dd className="text-xl font-semibold tabular-nums text-(--theme-text-900)">{activityCount}</dd>
        </div>
      </dl>
      <ul className="space-y-3">
        {rows.map(({ activityType, minutes }) => (
          <li key={activityType.id}>
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="flex min-w-0 items-center gap-2 text-(--theme-text-700)">
                <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: activityType.color }} />
                <span className="truncate">{activityType.name}</span>
              </span>
              <span className="shrink-0 font-medium tabular-nums text-(--theme-text-900)">{formatDuration(minutes)}</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full" style={{ width: `${(minutes / total) * 100}%`, backgroundColor: activityType.color }} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
