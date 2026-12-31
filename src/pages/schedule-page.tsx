import { ChevronLeft, Plus, Users } from 'lucide-react'
import { EmptyState } from '../components/empty-state'
import type { ReactNode } from 'react'
import { DetailsPanel, DetailsToggle } from '../components/details-panel'
import { Legend } from '../components/legend'
import { ScenarioTabs } from '../components/scenario-tabs'
import type { ScenarioTabsProps } from '../components/scenario-tabs'
import { ScheduleGrid } from '../components/schedule-grid'
import type { ScheduleGridProps } from '../components/schedule-grid'
import { TooltipButton } from '../components/tooltip'
import { useDetailsPanel } from '../hooks/use-details-panel'
import { cn } from '../lib/misc'
import type { Activity, Category, Scenario, Schedule } from '../types'

type Props = {
  /** O cronograma aberto (sem nenhum: o aviso com "Novo cronograma"). */
  schedule: Schedule | undefined
  /** O cenário aberto na grade. */
  scenario: Scenario | null
  categories: Category[]
  /** Atividades de todos os cenários do cronograma ("Mais detalhes" mostra as do cenário aberto). */
  detailsActivities: Activity[]
  mobile: boolean
  /** Celular: volta para a lista de cronogramas. */
  onBack: () => void
  onCreateSchedule: () => void
  /** Ações das abas dos cenários (no rodapé da grade). */
  scenarioActions: Omit<ScenarioTabsProps, 'scenarios' | 'mainScenarioId' | 'activeId'>
  /** A grade (o cronograma, o cenário, os cantos e o painel ao lado vêm desta página). */
  gridProps: Omit<ScheduleGridProps, 'scheduleId' | 'scenarioId' | 'footer' | 'roundedBottom' | 'sidePanelOpen'>
  /** Dentro do card da grade, à esquerda (no computador): as bolinhas dos profissionais, para trocar de cronograma. */
  switcher?: ReactNode
}

/**
 * Tela do cronograma: no topo, o nome (no celular, o voltar) e o botão "Mais detalhes"; embaixo, o card da grade (no
 * computador, com as bolinhas dos profissionais à esquerda, dentro dele), as abas dos cenários no rodapé e, ao lado, o
 * painel "Mais detalhes" (em telas menores, um drawer). O estado da grade
 * (seleção, popovers, arrastes) fica no App, que também cuida dos atalhos e dos menus.
 */
export function SchedulePage({
  schedule,
  scenario,
  categories,
  detailsActivities,
  mobile,
  onBack,
  onCreateSchedule,
  scenarioActions,
  gridProps,
  switcher,
}: Props) {
  const details = useDetailsPanel({ remember: true })

  if (!schedule || !scenario) {
    return (
      <main className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex flex-1 border-t border-(--theme-border)">
          <EmptyState
            icon={<Users size={24} />}
            title="Nenhum profissional ainda"
            text="Cadastre cada profissional com o cronograma da semana dele. Os horários livres aparecem na agenda, prontos para agendar."
            action={
              <button type="button" onClick={onCreateSchedule} className="btn btn-primary">
                <Plus size={16} /> Novo profissional
              </button>
            }
          />
        </div>
      </main>
    )
  }

  /** "Mais detalhes" do cronograma aberto (painel ao lado da grade e drawer do celular). */
  const detailsProps = { scenarioId: scenario.id, days: schedule.grid.days, activities: detailsActivities, categories }

  return (
    <main className="flex min-h-0 min-w-0 flex-1 flex-col">
      {/* Header: nome do cronograma no meio e, à direita, o resumo. */}
      {/* (no desktop, -mr-3 desfaz o espaço da direita: o botão "Mais detalhes" fica alinhado à borda da grade) */}
      <div
        className={cn(
          'grid min-h-15 grid-cols-[1fr_auto_1fr] items-center gap-2 p-3 print:mr-0 print:px-0',
          !mobile && '-mr-3',
        )}
      >
        {mobile ? (
          // Celular: volta para a lista de cronogramas.
          <TooltipButton
            onClick={onBack}
            content="Voltar para os profissionais"
            side="bottom"
            className="btn-icon -ml-1 justify-self-start print:hidden"
            aria-label="Voltar para os profissionais"
          >
            <ChevronLeft size={20} />
          </TooltipButton>
        ) : (
          <div aria-hidden />
        )}
        <div className="flex min-w-0 items-center justify-center gap-0.5">
          {/* Só o nome (para renomear: menu do cronograma → Editar). */}
          <h2 className="min-w-0 truncate px-1.5 py-0.5 text-center text-base font-semibold text-(--theme-text-900) sm:text-lg print:text-2xl">
            {schedule.name}
          </h2>
        </div>
        <div className="flex justify-end">
          {/* Liga/desliga o painel "Mais detalhes" (ativo enquanto ele está aberto). */}
          <DetailsToggle state={details} />
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-3 lg:flex-row">
        <ScheduleGrid
          key={`${schedule.id}|${scenario.id}`}
          {...gridProps}
          scheduleId={schedule.id}
          scenarioId={scenario.id}
          roundedBottom={!mobile}
          sidePanelOpen={details.sideOpen}
          leading={switcher}
          footer={
            <ScenarioTabs
              {...scenarioActions}
              scenarios={schedule.scenarios}
              mainScenarioId={schedule.mainScenarioId}
              activeId={scenario.id}
            />
          }
        />
        {/* Painel "Mais detalhes" à direita da grade (em telas menores, um drawer) */}
        <DetailsPanel state={details} mobile={mobile} {...detailsProps} />
      </div>
      {/* Legenda só na impressão */}
      <div className="mt-3 hidden print:block">
        <Legend categories={categories} />
      </div>
    </main>
  )
}
