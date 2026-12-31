import { cn } from '../lib/misc'
import type { Activity, Category, DayIndex } from '../types'
import { Summary } from './summary'

type Props = {
  /** Cenário aberto na grade. */
  scenarioId: string
  /** Dias da grade (para o resumo por dia). */
  days: DayIndex[]
  /** Atividades do cronograma (de todos os cenários). */
  activities: Activity[]
  categories: Category[]
  /** Classe do cabeçalho (no painel: fixo no topo, no padrão do cabeçalho dos dias da grade). */
  headerClassName?: string
  /** Classe do conteúdo. */
  panelClassName?: string
  /** Sem o cabeçalho "Detalhes" (no drawer, o título é o dele). */
  hideHeader?: boolean
}

/**
 * "Mais detalhes" do cronograma (painel ao lado da grade ou drawer no celular): o cabeçalho "Detalhes" e, embaixo, as
 * horas e atividades do cenário aberto, por categoria e por dia.
 */
export function ScheduleDetails({
  scenarioId,
  days,
  activities,
  categories,
  headerClassName,
  panelClassName,
  hideHeader = false,
}: Props) {
  return (
    <div className="flex flex-col">
      {!hideHeader && (
        <h2
          className={cn(
            'border-b border-(--theme-border-strong) py-2 text-center text-sm font-semibold text-(--theme-text-900)',
            headerClassName,
          )}
        >
          Detalhes
        </h2>
      )}
      <div className={panelClassName}>
        <Summary
          activities={activities.filter((a) => a.scenarioId === scenarioId)}
          categories={categories}
          days={days}
        />
      </div>
    </div>
  )
}
