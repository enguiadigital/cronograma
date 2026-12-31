import { Info } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import type { ComponentProps, ReactNode } from 'react'
import type { DetailsPanelState, SidePanelState } from '../hooks/use-details-panel'
import { cn } from '../lib/misc'
import { ScheduleDetails } from './schedule-details'
import { SummaryDrawer } from './summary-drawer'
import { TooltipButton } from './tooltip'

/** Botão redondo "Mais detalhes" (no header, à direita): aberto, fica com o fundo branco e o ícone na cor do tema. */
export function DetailsToggle({ state }: { state: DetailsPanelState }) {
  return (
    <TooltipButton
      content={state.shown ? 'Ocultar detalhes' : 'Mais detalhes'}
      side="left"
      aria-label="Mais detalhes"
      aria-pressed={state.shown}
      onClick={state.toggle}
      className={cn(
        'grid size-9 shrink-0 cursor-pointer place-items-center rounded-full outline-none hover:bg-white hover:text-(--theme-icon) focus-visible:ring-2 focus-visible:ring-(--theme-icon) print:hidden',
        state.shown ? 'bg-white text-(--theme-icon)' : 'text-(--theme-text-500)',
      )}
    >
      <Info size={18} />
    </TooltipButton>
  )
}

/**
 * Painel "Mais detalhes", à direita da grade (só em telas grandes; nas menores é um drawer). Card igual ao da
 * grade: branco e neutro, sem borda, sombra bem sutil; no desktop, todos os cantos arredondados.
 */
const sidePanelClass =
  'theme-neutral flex w-80 shrink-0 flex-col overflow-y-auto rounded-tl-xl bg-(--theme-bg) shadow-[0_1px_3px_0_rgb(15_23_42/0.06),0_1px_2px_-1px_rgb(15_23_42/0.04)] print:hidden'

/**
 * Um painel lateral (o "Mais detalhes", os filtros da agenda): ao lado do card (vai depois dele, numa linha com
 * `gap-3`), com `side`; em telas menores, um drawer com `title`, com `drawer`.
 */
export function SidePanel({
  state,
  mobile,
  label,
  title,
  side,
  drawer,
}: {
  state: SidePanelState
  mobile: boolean
  /** Nome do painel (leitores de tela). */
  label: string
  /** Título do drawer. */
  title: string
  side: ReactNode
  drawer: ReactNode
}) {
  const reduceMotion = useReducedMotion()
  return (
    <>
      {/*
        Abre e fecha animando a largura (o card acompanha) com fade; a margem negativa compensa o
        gap-3 quando fechado, para não haver salto no fim. Sem animação na primeira carga e com
        "reduzir movimento". `overflow-clip` com margem: corta o conteúdo durante a animação sem
        cortar a sombra do card.
      */}
      <AnimatePresence initial={false}>
        {state.sideOpen && (
          <motion.div
            key="side-panel"
            className="flex shrink-0 overflow-clip [overflow-clip-margin:4px] print:hidden"
            initial={{ width: 0, marginLeft: -12, opacity: 0 }}
            animate={{ width: 320, marginLeft: 0, opacity: 1 }}
            exit={{ width: 0, marginLeft: -12, opacity: 0 }}
            transition={reduceMotion ? { duration: 0 } : { duration: 0.28, ease: [0.32, 0.72, 0, 1] }}
          >
            <aside className={cn(sidePanelClass, !mobile && 'rounded-xl')} aria-label={label}>
              {side}
            </aside>
          </motion.div>
        )}
      </AnimatePresence>
      {state.compact && (
        <SummaryDrawer open={state.drawerOpen} onOpenChange={state.setDrawerOpen} title={title}>
          {drawer}
        </SummaryDrawer>
      )}
    </>
  )
}

/** O "Mais detalhes" em si: o painel ao lado da grade ou, em telas menores, o drawer. */
export function DetailsPanel({
  state,
  mobile,
  ...details
}: { state: DetailsPanelState; mobile: boolean } & Omit<
  ComponentProps<typeof ScheduleDetails>,
  'headerClassName' | 'panelClassName'
>) {
  return (
    <SidePanel
      state={state}
      mobile={mobile}
      label="Detalhes"
      title="Detalhes"
      side={
        <ScheduleDetails
          {...details}
          // Cabeçalho no mesmo padrão do cabeçalho dos dias da grade (altura, texto e linha de baixo).
          headerClassName="sticky top-0 z-10 shrink-0 bg-(--theme-bg)"
          panelClassName="p-4"
        />
      }
      // No drawer, o título é o do próprio drawer (sem o cabeçalho "Detalhes" de dentro).
      drawer={<ScheduleDetails {...details} hideHeader />}
    />
  )
}
