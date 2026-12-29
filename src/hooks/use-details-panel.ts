import { useEffect, useState } from 'react'
import { loadSummaryOpen, saveSummaryOpen } from '../data/schedule-repository'
import { useMediaQuery } from './use-media-query'

/**
 * Estado do "Mais detalhes": em telas grandes, o painel ao lado da grade (aberto ou fechado como da última vez neste
 * aparelho); nas menores, um drawer que sobe de baixo e começa sempre fechado. `remember`: guarda a escolha do painel
 * (a página do link compartilhado só lê, não grava).
 */
export function useDetailsPanel({ remember }: { remember: boolean }) {
  const [panelOpen, setPanelOpen] = useState(loadSummaryOpen)
  useEffect(() => {
    if (remember) saveSummaryOpen(panelOpen)
  }, [panelOpen, remember])
  const compact = useMediaQuery('(max-width: 1023px)')
  const [drawerOpen, setDrawerOpen] = useState(false)
  return {
    /** Aberto (painel ou drawer, conforme a tela). */
    shown: compact ? drawerOpen : panelOpen,
    toggle: () => (compact ? setDrawerOpen((open) => !open) : setPanelOpen((open) => !open)),
    /** O painel ao lado da grade está aberto (a grade arredonda o canto de cima à direita). */
    sideOpen: panelOpen && !compact,
    compact,
    drawerOpen,
    setDrawerOpen,
  }
}

export type DetailsPanelState = ReturnType<typeof useDetailsPanel>
