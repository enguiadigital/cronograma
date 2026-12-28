import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react'

/** Retângulo da seleção por área, em px relativos ao conteúdo da grade (acompanha a rolagem). */
type MarqueeRect = { left: number; top: number; width: number; height: number }

type Options = {
  /** Conteúdo da grade (onde o retângulo é desenhado; referência das coordenadas). */
  contentRef: RefObject<HTMLElement | null>
  /** Seleção atual: a área soma a ela (como o Ctrl/⌘+clique). */
  selectedIds: ReadonlySet<string>
  /** Nova seleção (a de antes + as atividades tocadas pela área), atualizada durante o arraste. */
  onSelect: (ids: ReadonlySet<string>) => void
}

const THRESHOLD_PX = 4

/**
 * Seleção por área: Ctrl/⌘ ou Shift + clicar e arrastar em qualquer ponto da grade (inclusive em cima de uma
 * atividade) desenha um retângulo, e as atividades que ele toca (em qualquer dia) entram na seleção. Esc cancela e
 * volta à seleção de antes. Sem arrastar (só o clique), chama `onClick`, se houver.
 */
export function useMarqueeSelect(options: Options) {
  const optionsRef = useRef(options)
  useLayoutEffect(() => {
    optionsRef.current = options
  })
  const [rect, setRect] = useState<MarqueeRect | null>(null)
  const cleanupRef = useRef<(() => void) | null>(null)
  useEffect(() => () => cleanupRef.current?.(), [])

  const start = useCallback((e: ReactPointerEvent, onClick?: () => void) => {
    const content = optionsRef.current.contentRef.current
    if (e.button !== 0 || !content || cleanupRef.current) return
    e.preventDefault()
    e.stopPropagation()
    const base = optionsRef.current.selectedIds
    const pointerId = e.pointerId
    // Ponto inicial em coordenadas do conteúdo (continua certo se a grade rolar durante o arraste).
    const box0 = content.getBoundingClientRect()
    const origin = { x: e.clientX - box0.left, y: e.clientY - box0.top }
    let moved = false
    let last = { x: e.clientX, y: e.clientY }

    const update = () => {
      const box = content.getBoundingClientRect()
      const x = last.x - box.left
      const y = last.y - box.top
      const r = {
        left: Math.min(origin.x, x),
        top: Math.min(origin.y, y),
        width: Math.abs(x - origin.x),
        height: Math.abs(y - origin.y),
      }
      setRect(r)
      const hit = new Set(base)
      for (const el of content.querySelectorAll<HTMLElement>('[data-activity-id]')) {
        const a = el.getBoundingClientRect()
        if (a.width === 0) continue // dia escondido (celular)
        const al = a.left - box.left
        const at = a.top - box.top
        if (al < r.left + r.width && al + a.width > r.left && at < r.top + r.height && at + a.height > r.top) {
          hit.add(el.dataset.activityId!)
        }
      }
      optionsRef.current.onSelect(hit)
    }

    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return
      last = { x: ev.clientX, y: ev.clientY }
      if (!moved) {
        if (Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < THRESHOLD_PX) return
        moved = true
        document.body.classList.add('is-dragging')
      }
      update()
    }
    const onScroll = () => moved && update()
    const finish = () => {
      cleanupRef.current?.()
      cleanupRef.current = null
      document.body.classList.remove('is-dragging')
      setRect(null)
    }
    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return
      finish()
      if (!moved && ev.type === 'pointerup') onClick?.()
      // Depois de arrastar, o "click" que o navegador dispara ao soltar (ex.: em cima de um cabeçalho de dia) não
      // conta como clique.
      if (moved) {
        const swallow = (c: MouseEvent) => {
          c.stopPropagation()
          c.preventDefault()
        }
        window.addEventListener('click', swallow, { capture: true, once: true })
        setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 0)
      }
    }
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape') return
      if (moved) optionsRef.current.onSelect(base)
      finish()
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    window.addEventListener('keydown', onKey)
    window.addEventListener('scroll', onScroll, true)
    cleanupRef.current = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', onScroll, true)
    }
  }, [])

  return { marquee: rect, startMarquee: start }
}
