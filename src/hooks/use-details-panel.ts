import { useEffect, useState } from 'react'
import { loadSummaryOpen, saveSummaryOpen } from '../data/schedule-repository'
import { useMediaQuery } from './use-media-query'

/**
 * Estado de um painel lateral (o "Mais detalhes" do cronograma, os filtros da agenda): em telas grandes, o painel ao
 * lado do card (`initialOpen`: aberto ou fechado ao começar); nas menores, um drawer que sobe de baixo e começa sempre
 * fechado.
 */
export function useSidePanel(initialOpen: boolean | (() => boolean)) {
  const [panelOpen, setPanelOpen] = useState(initialOpen)
  const compact = useMediaQuery('(max-width: 1023px)')
  const [drawerOpen, setDrawerOpen] = useState(false)
  return {
    /** Aberto (painel ou drawer, conforme a tela). */
    shown: compact ? drawerOpen : panelOpen,
    toggle: () => (compact ? setDrawerOpen((open) => !open) : setPanelOpen((open) => !open)),
    /** A escolha do painel de telas grandes (para guardar). */
    panelOpen,
    /** O painel ao lado do card está aberto (o card arredonda o canto de cima à direita). */
    sideOpen: panelOpen && !compact,
    compact,
    drawerOpen,
    setDrawerOpen,
  }
}

export type SidePanelState = ReturnType<typeof useSidePanel>

/**
 * Estado do "Mais detalhes": o painel abre ou fecha como da última vez neste aparelho. `remember`: guarda a escolha do
 * painel (a página do link compartilhado só lê, não grava).
 */
export function useDetailsPanel({ remember }: { remember: boolean }) {
  const state = useSidePanel(loadSummaryOpen)
  useEffect(() => {
    if (remember) saveSummaryOpen(state.panelOpen)
  }, [state.panelOpen, remember])
  return state
}

export type DetailsPanelState = SidePanelState
