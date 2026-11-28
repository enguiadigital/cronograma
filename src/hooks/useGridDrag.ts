import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react'
import { validateActivity } from '../lib/conflict'
import { STEP, cellAtOffset, clamp, pixelDeltaToMinutes } from '../lib/time'
import type { DayIndex, ScheduleSettings, Activity, TimeRange } from '../types'

export type DragMode = 'create' | 'move' | 'resize-start' | 'resize-end'

/** Id da prévia ao arrastar o bloco provisório (área selecionada ou atividade sendo criada). */
export const DRAFT_ID = '__draft__'

/** Prévia (ghost) da posição final durante o arraste. */
export type DragPreview = TimeRange & {
  mode: DragMode
  activityId?: string
  typeId?: string
  valid: boolean
  /** Mover com Ctrl (ou Alt/⌥) pressionado: solta uma cópia e mantém a original no lugar. */
  copy?: boolean
}

type Session = {
  mode: DragMode
  pointerId: number
  originX: number
  originY: number
  /** Deslocamento do ponteiro dentro da coluna no início do arraste (px). */
  originOffset: number
  moved: boolean
  day: DayIndex
  /** Célula âncora (somente no modo "create"). */
  anchor: number
  activity?: Activity
  /** Arrastando o bloco provisório (não uma atividade): `activity` é uma atividade de mentira com o período dele. */
  draft?: boolean
  last?: DragPreview
  /** Modo cópia (só ao mover): Ctrl/Alt pressionado, atualizado durante o arraste. */
  copy: boolean
  lastX: number
  lastY: number
}

type Options = {
  agendaId: string
  /** Altura atual de uma linha de 30 min, em px. */
  rowHeight: number
  /** Dias exibidos e período da grade. */
  settings: ScheduleSettings
  /** Atividades da agenda atual (usadas para validar sobreposição). */
  activities: readonly Activity[]
  getColumn: (day: DayIndex) => HTMLElement | null
  scrollContainer: RefObject<HTMLElement | null>
  /** Área escolhida na grade: por arraste ou por um clique (`clicked`, uma célula de 30 min). */
  onCreate: (range: TimeRange, clicked: boolean) => void
  onCommit: (activityId: string, range: TimeRange) => void
  /** Arraste com Ctrl/Alt pressionado: cria uma cópia da atividade no lugar em que foi solta. */
  onCopy: (activity: Activity, range: TimeRange) => void
  /** Clique sem arraste numa atividade. `additive` = Ctrl/⌘ pressionado (seleção múltipla). */
  onActivityClick: (activity: Activity, additive: boolean) => void
  onReject: (message: string) => void
  /** O arraste começou de fato (o ponteiro se moveu além do limiar): ex., fechar um popover aberto. */
  onDragStart?: (draft: boolean) => void
  /** O bloco provisório foi movido/esticado para este período (sem conflito). */
  onDraftChange?: (range: TimeRange) => void
  /** Clique (sem arraste) no bloco provisório. */
  onDraftClick?: () => void
}

const DRAG_THRESHOLD_PX = 4
/**
 * No toque, o arraste só começa depois de segurar o dedo parado este tempo (ms). Antes disso, mexer o dedo rola a
 * grade normalmente; um toque rápido continua sendo um toque.
 */
const LONG_PRESS_MS = 350
/** Quanto o dedo pode tremer (px) enquanto segura, antes de virar rolagem. */
const LONG_PRESS_SLOP_PX = 8

/** Tecla de cópia ao arrastar: Ctrl (ou Alt/⌥, o padrão do macOS). */
const isCopyKey = (ev: { ctrlKey: boolean; altKey: boolean }) => ev.ctrlKey || ev.altKey
const AUTOSCROLL_EDGE_PX = 48
const AUTOSCROLL_SPEED_PX = 14

/**
 * Lógica de clicar-e-arrastar da grade: criar (seleção vertical), mover e redimensionar.
 * Implementada com pointer events (funciona com mouse, caneta e toque).
 * Tudo encaixa de 30 em 30 minutos; conflitos ficam marcados como `valid: false`
 * e são revertidos ao soltar.
 */
export function useGridDrag(options: Options) {
  const optionsRef = useRef(options)
  useLayoutEffect(() => {
    optionsRef.current = options
  })

  const sessionRef = useRef<Session | null>(null)
  const cleanupRef = useRef<(() => void) | null>(null)
  const [preview, setPreview] = useState<DragPreview | null>(null)

  useEffect(() => () => cleanupRef.current?.(), [])

  const columnOffset = (day: DayIndex, clientY: number) => {
    const el = optionsRef.current.getColumn(day)
    return el ? clientY - el.getBoundingClientRect().top : 0
  }

  const dayAtX = (clientX: number): DayIndex | null => {
    for (const day of optionsRef.current.settings.days) {
      const rect = optionsRef.current.getColumn(day)?.getBoundingClientRect()
      if (rect && rect.width > 0 && clientX >= rect.left && clientX < rect.right) return day
    }
    return null
  }

  const computePreview = (session: Session, clientX: number, clientY: number): DragPreview => {
    const { activity, mode } = session
    const { rowHeight, settings } = optionsRef.current
    const { startMinutes: DAY_START, endMinutes: DAY_END } = settings
    const offset = columnOffset(session.day, clientY)
    let range: TimeRange

    if (mode === 'create' || !activity) {
      const cell = cellAtOffset(offset, rowHeight, DAY_START, DAY_END)
      range = {
        day: session.day,
        startMinutes: Math.min(session.anchor, cell),
        endMinutes: Math.max(session.anchor, cell) + STEP,
      }
    } else {
      const delta = pixelDeltaToMinutes(offset - session.originOffset, rowHeight)
      if (mode === 'move') {
        const duration = activity.endMinutes - activity.startMinutes
        const day = dayAtX(clientX) ?? session.last?.day ?? activity.day
        const start = clamp(activity.startMinutes + delta, DAY_START, DAY_END - duration)
        range = { day, startMinutes: start, endMinutes: start + duration }
      } else if (mode === 'resize-end') {
        const end = clamp(activity.endMinutes + delta, activity.startMinutes + STEP, DAY_END)
        range = {
          day: activity.day,
          startMinutes: activity.startMinutes,
          endMinutes: end,
        }
      } else {
        const start = clamp(activity.startMinutes + delta, DAY_START, activity.endMinutes - STEP)
        range = {
          day: activity.day,
          startMinutes: start,
          endMinutes: activity.endMinutes,
        }
      }
    }

    const { activities, agendaId } = optionsRef.current
    const copy = mode === 'move' && session.copy
    // A cópia não pode sobrepor nem a própria original (que continua no lugar).
    const valid =
      validateActivity(activities, { ...range, agendaId }, copy ? undefined : activity?.id, settings) === null
    return {
      ...range,
      mode,
      activityId: activity?.id,
      typeId: activity?.typeId,
      valid,
      copy,
    }
  }

  const autoScroll = (clientY: number) => {
    const container = optionsRef.current.scrollContainer.current
    if (!container) return
    const rect = container.getBoundingClientRect()
    if (clientY < rect.top + AUTOSCROLL_EDGE_PX) container.scrollTop -= AUTOSCROLL_SPEED_PX
    else if (clientY > rect.bottom - AUTOSCROLL_EDGE_PX) container.scrollTop += AUTOSCROLL_SPEED_PX
  }

  const finish = useCallback(() => {
    cleanupRef.current?.()
    cleanupRef.current = null
    sessionRef.current = null
    document.body.classList.remove('is-dragging', 'is-copying')
    setPreview(null)
  }, [])

  const begin = useCallback(
    (
      e: ReactPointerEvent,
      session: Omit<Session, 'pointerId' | 'originX' | 'originY' | 'moved' | 'copy' | 'lastX' | 'lastY'>,
    ) => {
      if (e.button !== 0 || sessionRef.current) return
      // Evita seleção de texto com o mouse; no toque, deixa o navegador decidir (rolagem).
      if (e.pointerType === 'mouse') e.preventDefault()
      e.stopPropagation()

      const s: Session = {
        ...session,
        pointerId: e.pointerId,
        originX: e.clientX,
        originY: e.clientY,
        moved: false,
        copy: isCopyKey(e),
        lastX: e.clientX,
        lastY: e.clientY,
      }
      sessionRef.current = s

      /** Liga/desliga o modo cópia (Ctrl/Alt pressionado ou solto a qualquer momento do arraste). */
      const syncCopy = (ev: { ctrlKey: boolean; altKey: boolean }) => {
        const copy = s.mode === 'move' && !s.draft && isCopyKey(ev)
        if (copy === s.copy) return
        s.copy = copy
        if (!s.moved) return
        document.body.classList.toggle('is-copying', copy)
        s.last = computePreview(s, s.lastX, s.lastY)
        setPreview(s.last)
      }

      // Toque: arraste só depois de segurar. Ao "armar", já mostra a prévia (a célula ou a atividade levantada) e
      // vibra de leve; daí em diante, mexer o dedo arrasta (e a página não rola).
      let armed = e.pointerType !== 'touch'
      const longPress =
        armed ||
        window.setTimeout(() => {
          armed = true
          navigator.vibrate?.(12)
          s.moved = true
          optionsRef.current.onDragStart?.(!!s.draft)
          document.body.classList.add('is-dragging')
          s.last = computePreview(s, s.lastX, s.lastY)
          setPreview(s.last)
        }, LONG_PRESS_MS)
      const onTouchMove = (ev: TouchEvent) => {
        if (armed && ev.cancelable) ev.preventDefault()
      }

      const onMove = (ev: PointerEvent) => {
        if (ev.pointerId !== s.pointerId) return
        if (!armed) {
          // Mexeu antes de segurar o suficiente: é rolagem, desiste do arraste.
          if (Math.hypot(ev.clientX - s.originX, ev.clientY - s.originY) > LONG_PRESS_SLOP_PX) finish()
          return
        }
        s.lastX = ev.clientX
        s.lastY = ev.clientY
        s.copy = s.mode === 'move' && !s.draft && isCopyKey(ev)
        if (!s.moved) {
          if (Math.hypot(ev.clientX - s.originX, ev.clientY - s.originY) < DRAG_THRESHOLD_PX) return
          s.moved = true
          optionsRef.current.onDragStart?.(!!s.draft)
          document.body.classList.add('is-dragging')
        }
        document.body.classList.toggle('is-copying', s.copy)
        autoScroll(ev.clientY)
        s.last = computePreview(s, ev.clientX, ev.clientY)
        setPreview(s.last)
      }

      const onUp = (ev: PointerEvent) => {
        if (ev.pointerId !== s.pointerId) return
        const opts = optionsRef.current
        s.copy = s.mode === 'move' && !s.draft && isCopyKey(ev)
        const result = s.moved ? computePreview(s, ev.clientX, ev.clientY) : null
        finish()

        if (!result) {
          // Clique sem arraste.
          if (s.draft) {
            opts.onDraftClick?.()
          } else if (s.mode === 'create') {
            opts.onCreate({ day: s.day, startMinutes: s.anchor, endMinutes: s.anchor + STEP }, true)
          } else if (s.activity) {
            opts.onActivityClick(s.activity, ev.ctrlKey || ev.metaKey)
          }
          return
        }
        const unchanged =
          s.activity &&
          result.day === s.activity.day &&
          result.startMinutes === s.activity.startMinutes &&
          result.endMinutes === s.activity.endMinutes
        // Solta no mesmo lugar: nada muda (nem cópia, que ficaria por cima da original).
        if (s.mode !== 'create' && unchanged) return
        if (!result.valid) {
          opts.onReject(
            s.mode === 'create' || s.draft
              ? 'O intervalo selecionado se sobrepõe a outra atividade.'
              : result.copy
                ? 'A cópia não cabe aí: conflito com outra atividade.'
                : 'Conflito com outra atividade — alteração revertida.',
          )
          return
        }
        const range = {
          day: result.day,
          startMinutes: result.startMinutes,
          endMinutes: result.endMinutes,
        }
        if (s.draft) {
          opts.onDraftChange?.(range)
        } else if (s.mode === 'create') {
          opts.onCreate(result, false)
        } else if (s.activity && result.copy) {
          opts.onCopy(s.activity, range)
        } else if (s.activity) {
          opts.onCommit(s.activity.id, {
            day: result.day,
            startMinutes: result.startMinutes,
            endMinutes: result.endMinutes,
          })
        }
      }

      const onCancel = (ev: PointerEvent) => {
        if (ev.pointerId === s.pointerId) finish()
      }
      const onKey = (ev: KeyboardEvent) => {
        if (ev.key === 'Escape') finish()
        else syncCopy(ev)
      }
      const onKeyUp = (ev: KeyboardEvent) => syncCopy(ev)

      window.addEventListener('pointermove', onMove)
      window.addEventListener('pointerup', onUp)
      window.addEventListener('pointercancel', onCancel)
      window.addEventListener('keydown', onKey)
      window.addEventListener('keyup', onKeyUp)
      window.addEventListener('touchmove', onTouchMove, { passive: false })
      cleanupRef.current = () => {
        if (typeof longPress === 'number') window.clearTimeout(longPress)
        window.removeEventListener('touchmove', onTouchMove)
        window.removeEventListener('pointermove', onMove)
        window.removeEventListener('pointerup', onUp)
        window.removeEventListener('pointercancel', onCancel)
        window.removeEventListener('keydown', onKey)
        window.removeEventListener('keyup', onKeyUp)
      }
    },
    // computePreview/autoScroll leem tudo via refs; não precisam ser dependências.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [finish],
  )

  /** Pointer down numa área vazia de uma coluna: inicia a seleção para criar uma atividade. */
  const startCreate = useCallback(
    (e: ReactPointerEvent, day: DayIndex) => {
      // O pointerdown na grade não troca o foco (preventDefault, ver `begin`): tira o foco da atividade que o tinha,
      // senão ela continua com o contorno de foco ao selecionar uma área nova.
      const focused = document.activeElement
      if (e.button === 0 && focused instanceof HTMLElement && focused.closest('[data-activity]')) focused.blur()
      const offset = columnOffset(day, e.clientY)
      const { rowHeight, settings } = optionsRef.current
      begin(e, {
        mode: 'create',
        day,
        anchor: cellAtOffset(offset, rowHeight, settings.startMinutes, settings.endMinutes),
        originOffset: offset,
      })
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [begin],
  )

  /** Pointer down num atividade (corpo = mover; bordas = redimensionar). */
  const startActivityDrag = useCallback(
    (e: ReactPointerEvent, activity: Activity, mode: Exclude<DragMode, 'create'>) => {
      begin(e, {
        mode,
        day: activity.day,
        anchor: activity.startMinutes,
        originOffset: columnOffset(activity.day, e.clientY),
        activity,
      })
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [begin],
  )

  /** Pointer down no bloco provisório: move (inclusive para outro dia) ou estica, como uma atividade. */
  const startDraftDrag = useCallback(
    (e: ReactPointerEvent, range: TimeRange, mode: Exclude<DragMode, 'create'>) => {
      const { agendaId } = optionsRef.current
      begin(e, {
        mode,
        day: range.day,
        anchor: range.startMinutes,
        originOffset: columnOffset(range.day, e.clientY),
        activity: { id: DRAFT_ID, agendaId, typeId: '', ...range },
        draft: true,
      })
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [begin],
  )

  return { preview, startCreate, startActivityDrag, startDraftDrag }
}
