import type { ActivityType } from '../types'

type Props = {
  activityTypes: ActivityType[]
}

/** Legenda com todos os tipos de atividade e suas cores (exibida na impressão / PDF). */
export function Legend({ activityTypes }: Props) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-(--theme-text-700)">
      {activityTypes.map((t) => (
        <li key={t.id} className="flex items-center gap-1.5">
          <span className="size-3 rounded" style={{ backgroundColor: t.color }} />
          {t.name}
        </li>
      ))}
    </ul>
  )
}
