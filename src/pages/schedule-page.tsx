import { ChevronLeft, Info, Plus } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useState } from 'react'
import { Legend } from '../components/legend'
import { ScenarioTabs } from '../components/scenario-tabs'
import type { ScenarioTabsProps } from '../components/scenario-tabs'
import { ScheduleDetails } from '../components/schedule-details'
import { ScheduleGrid } from '../components/schedule-grid'
import type { ScheduleGridProps } from '../components/schedule-grid'
import { SummaryDrawer } from '../components/summary-drawer'
import { TooltipButton } from '../components/tooltip'
import { loadSummaryOpen, saveSummaryOpen } from '../data/schedule-repository'
import { useMediaQuery } from '../hooks/use-media-query'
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
}

/**
 * Painel "Mais detalhes", à direita da grade (só em telas grandes; nas menores é um drawer). Card igual ao da
 * grade: branco e neutro, sem borda, canto superior esquerdo arredondado, sombra bem sutil e colado nas bordas
 * direita e de baixo da tela.
 */
const sidePanelClass =
  'theme-neutral flex w-80 shrink-0 flex-col overflow-y-auto rounded-tl-xl bg-(--theme-bg) shadow-[0_1px_3px_0_rgb(15_23_42/0.06),0_1px_2px_-1px_rgb(15_23_42/0.04)] print:hidden'

/**
 * Tela do cronograma: no topo, o nome (no celular, o voltar) e o botão "Mais detalhes"; embaixo, a grade com as abas
 * dos cenários no rodapé e, ao lado, o painel "Mais detalhes" (em telas menores, um drawer). O estado da grade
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
}: Props) {
  const [summaryOpen, setSummaryOpen] = useState(loadSummaryOpen)
  const reduceMotion = useReducedMotion()
  useEffect(() => saveSummaryOpen(summaryOpen), [summaryOpen])
  /**
   * Telas menores (sem espaço para o painel ao lado da grade): as horas abrem num drawer que sobe de baixo.
   * Ele começa sempre fechado (não usa a preferência salva do painel).
   */
  const compactSummary = useMediaQuery('(max-width: 1023px)')
  const [summaryDrawerOpen, setSummaryDrawerOpen] = useState(false)
  const summaryShown = compactSummary ? summaryDrawerOpen : summaryOpen

  if (!schedule || !scenario) {
    return (
      <main className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="grid flex-1 place-items-center border-t border-(--theme-border) p-10 text-center">
          <div>
            <p className="font-medium text-(--theme-text-800)">Nenhum cronograma criado</p>
            <button type="button" onClick={onCreateSchedule} className="btn btn-primary mt-3">
              <Plus size={16} /> Novo cronograma
            </button>
          </div>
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
            content="Voltar para os cronogramas"
            side="bottom"
            className="btn-icon -ml-1 justify-self-start print:hidden"
            aria-label="Voltar para os cronogramas"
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
          <TooltipButton
            content={summaryShown ? 'Ocultar detalhes' : 'Mais detalhes'}
            side="left"
            aria-label="Mais detalhes"
            aria-pressed={summaryShown}
            onClick={() => (compactSummary ? setSummaryDrawerOpen((open) => !open) : setSummaryOpen((open) => !open))}
            // Botão redondo; aberto, fica com o fundo branco e o ícone na cor do tema.
            className={cn(
              'grid size-9 shrink-0 cursor-pointer place-items-center rounded-full outline-none hover:bg-white hover:text-(--theme-icon) focus-visible:ring-2 focus-visible:ring-(--theme-icon) print:hidden',
              summaryShown ? 'bg-white text-(--theme-icon)' : 'text-(--theme-text-500)',
            )}
          >
            <Info size={18} />
          </TooltipButton>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-3 lg:flex-row">
        <ScheduleGrid
          key={`${schedule.id}|${scenario.id}`}
          {...gridProps}
          scheduleId={schedule.id}
          scenarioId={scenario.id}
          roundedBottom={!mobile}
          sidePanelOpen={summaryOpen && !compactSummary}
          footer={
            <ScenarioTabs
              {...scenarioActions}
              scenarios={schedule.scenarios}
              mainScenarioId={schedule.mainScenarioId}
              activeId={scenario.id}
            />
          }
        />
        {/* Painel "Mais detalhes" à direita da grade (em telas menores, o drawer abaixo) */}
        {/*
          Abre e fecha animando a largura (a grade acompanha) com fade; a margem negativa compensa o
          gap-3 quando fechado, para não haver salto no fim. Sem animação na primeira carga e com
          "reduzir movimento". `overflow-clip` com margem: corta o conteúdo durante a animação sem
          cortar a sombra do card.
        */}
        <AnimatePresence initial={false}>
          {summaryOpen && !compactSummary && (
            <motion.div
              key="summary-panel"
              className="flex shrink-0 overflow-clip [overflow-clip-margin:4px] print:hidden"
              initial={{ width: 0, marginLeft: -12, opacity: 0 }}
              animate={{ width: 320, marginLeft: 0, opacity: 1 }}
              exit={{ width: 0, marginLeft: -12, opacity: 0 }}
              transition={reduceMotion ? { duration: 0 } : { duration: 0.28, ease: [0.32, 0.72, 0, 1] }}
            >
              <aside
                // No desktop o painel não encosta na direita nem embaixo: todos os cantos arredondados.
                className={cn(sidePanelClass, !mobile && 'rounded-xl')}
                aria-label="Mais detalhes"
              >
                <ScheduleDetails
                  {...detailsProps}
                  // Cabeçalho no mesmo padrão do cabeçalho dos dias da grade (altura, texto e linha de baixo).
                  headerClassName="sticky top-0 z-10 shrink-0 bg-(--theme-bg)"
                  panelClassName="p-4"
                />
              </aside>
            </motion.div>
          )}
        </AnimatePresence>
        {compactSummary && (
          <SummaryDrawer open={summaryDrawerOpen} onOpenChange={setSummaryDrawerOpen}>
            <ScheduleDetails {...detailsProps} headerClassName="-mx-5 px-5" panelClassName="pt-4" />
          </SummaryDrawer>
        )}
      </div>
      {/* Legenda só na impressão */}
      <div className="mt-3 hidden print:block">
        <Legend categories={categories} />
      </div>
    </main>
  )
}
