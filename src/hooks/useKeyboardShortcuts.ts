import { useEffect, useRef } from 'react'
import type { ArrowDirection } from '../lib/navigation'

type Handlers = {
  enabled: boolean
  onUndo: () => void
  onRedo: () => void
  onDelete: () => void
  onEscape: () => void
  onCopy: () => void
  onCut: () => void
  onPaste: () => void
  /** Setas: navegar entre as atividades (Shift soma à seleção). */
  /** Retorna true se navegou (senão a seta mantém o comportamento normal, como rolar a página). */
  onArrow: (direction: ArrowDirection, extend: boolean) => boolean
}

const ARROWS: Record<string, ArrowDirection> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return (
    target.isContentEditable ||
    ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) ||
    target.getAttribute('role') === 'combobox' // select personalizado (components/Select.tsx)
  )
}

/**
 * Ctrl/Cmd+Z desfaz, Ctrl/Cmd+Y ou Ctrl/Cmd+Shift+Z refaz, Ctrl/Cmd+C copia, Ctrl/Cmd+X recorta e Ctrl/Cmd+V cola atividades,
 * Delete/Backspace exclui a atividade selecionada, as setas navegam entre as atividades. Em campos de texto as teclas mantêm o comportamento normal.
 */
export function useKeyboardShortcuts(handlers: Handlers) {
  const ref = useRef(handlers)
  useEffect(() => {
    ref.current = handlers
  })

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const h = ref.current
      if (!h.enabled || isEditableTarget(e.target)) return
      // Diálogo de confirmação (ou outro modal) aberto: os atalhos da grade não valem.
      if (document.querySelector('[data-modal]')) return
      const mod = e.ctrlKey || e.metaKey
      const key = e.key.toLowerCase()

      if (mod && key === 'z' && !e.shiftKey) {
        e.preventDefault()
        h.onUndo()
      } else if (mod && (key === 'y' || (key === 'z' && e.shiftKey))) {
        e.preventDefault()
        h.onRedo()
      } else if (mod && key === 'c' && !e.shiftKey && !e.altKey) {
        // Não interfere se o usuário selecionou texto na página para copiar
        // (seleções acidentais dentro da grade, como num duplo clique, são ignoradas).
        const selection = window.getSelection()
        const inGrid = selection?.anchorNode?.parentElement?.closest('.schedule-scroll')
        if (selection?.toString() && !inGrid) return
        e.preventDefault()
        h.onCopy()
      } else if (mod && key === 'x' && !e.shiftKey && !e.altKey) {
        const selection = window.getSelection()
        const inGrid = selection?.anchorNode?.parentElement?.closest('.schedule-scroll')
        if (selection?.toString() && !inGrid) return
        e.preventDefault()
        h.onCut()
      } else if (mod && key === 'v' && !e.shiftKey && !e.altKey) {
        e.preventDefault()
        h.onPaste()
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault()
        h.onDelete()
      } else if (ARROWS[e.key] && !mod && !e.altKey) {
        // Dentro de menus/listas (role="menu", listbox…) as setas são deles.
        if (e.target instanceof HTMLElement && e.target.closest('[role="menu"],[role="listbox"],[role="radiogroup"]')) return
        if (h.onArrow(ARROWS[e.key], e.shiftKey)) e.preventDefault()
      } else if (e.key === 'Escape') {
        h.onEscape()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}
