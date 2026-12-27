import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react'
import { validateActivity } from '../lib/conflict'
import { STEP, cellAtOffset, clamp, pixelDeltaToMinutes } from '../lib/time'
import type { DayIndex, GridSettings, Activity, TimeRange } from '../types'

type DragMode = 'create' | 'move' | 'resize-start' | 'resize-end'

/** Prévia (ghost) da posição final durante o arraste. */
type DragPreview = TimeRange & {
  mode: DragMode
  activityId?: string
  categoryId?: string
  valid: boolean
  /** Mover com Alt/⌥ pressionado: solta uma cópia e mantém a original no lugar. */
  copy?: boolean
  /** Movendo várias selecionadas juntas: a nova posição de cada uma das outras (a arrastada é a prévia principal). */
  group?: GroupItem[]
  /** Criando: todos os dias da seleção (arrastando na horizontal passa por vários; `day` é o dia onde começou). */
  days?: DayIndex[]
}

/** Uma atividade do grupo arrastado e a nova posição dela. */
export type GroupItem = TimeRange & { activityId: string; categoryId: string }

type Session = {
  mode: DragMode
  pointerId: number
  originX: number
  originY: number
  /** Deslocamento do ponteiro dentro da coluna no início do arraste (px). */
  originOffset: number
  moved: boolean
  /**
   * `onDragStart` já foi avisado. Arrastando uma atividade, só depois de ela sair do lugar: um tremido do mouse no
   * clique (passa do limite de px, mas a atividade continua na mesma célula) não fecha o popover e conta como clique.
   */
  started: boolean
  day: DayIndex
  /** Célula âncora (somente no modo "create"). */
  anchor: number
  activity?: Activity
  /** Outras atividades selecionadas, movidas junto com `activity` (mesmo deslocamento de dia e de horário). */
  group?: Activity[]
  last?: DragPreview
  /** Modo cópia (só ao mover): Alt pressionado, atualizado durante o arraste. */
  copy: boolean
  lastX: number
  lastY: number
}

type Options = {
  scheduleId: string
  scenarioId: string
  /** Altura atual de uma linha de 30 min, em px. */
  rowHeight: number
  /** Dias exibidos e período da grade. */
  grid: GridSettings
  /** Atividades do cronograma atual (usadas para validar sobreposição). */
  activities: readonly Activity[]
  /** Selecionadas: arrastar (mover) uma delas leva todas juntas. */
  selectedIds: ReadonlySet<string>
  getColumn: (day: DayIndex) => HTMLElement | null
  scrollContainer: RefObject<HTMLElement | null>
  /**
   * Área escolhida na grade: por arraste ou por um clique (`clicked`, uma célula de 30 min). `days`: todos os dias
   * da seleção (arrastando na horizontal), com `range.day` entre eles.
   */
  onCreate: (range: TimeRange, clicked: boolean, days: DayIndex[]) => void
  onCommit: (activityId: string, range: TimeRange) => void
  /** Arraste com Alt pressionado: cria uma cópia da atividade no lugar em que foi solta. */
  onCopy: (activity: Activity, range: TimeRange) => void
  /** Várias selecionadas movidas juntas: a nova posição de cada uma (a arrastada inclusive). */
  onCommitGroup: (moves: { id: string; range: TimeRange }[]) => void
  /** Várias selecionadas arrastadas com Alt: uma cópia de cada na nova posição. */
  onCopyGroup: (items: { activity: Activity; range: TimeRange }[]) => void
  /** Clique sem arraste numa atividade. `additive` = Ctrl/⌘ ou Shift pressionado (seleção múltipla). */
  onActivityClick: (activity: Activity, additive: boolean) => void
  /** O arraste começou de fato (o ponteiro se moveu além do limiar): ex., fechar um popover aberto. */
  onDragStart?: () => void
}

const DRAG_THRESHOLD_PX = 4

/** A prévia do arraste ainda deixa a atividade onde ela está (mesmo dia e horário). Criando, nunca. */
function inPlace(s: Session, preview: DragPreview | null | undefined) {
  const a = s.activity
  return (
    !!a &&
    !!preview &&
    preview.day === a.day &&
    preview.startMinutes === a.startMinutes &&
    preview.endMinutes === a.endMinutes
  )
}
/**
 * No toque, o arraste só começa depois de segurar o dedo parado este tempo (ms). Antes disso, mexer o dedo rola a
 * grade normalmente; um toque rápido continua sendo um toque.
 */
const LONG_PRESS_MS = 350
/** Quanto o dedo pode tremer (px) enquanto segura, antes de virar rolagem. */
const LONG_PRESS_SLOP_PX = 8

/** Tecla de cópia ao arrastar: Alt/⌥ (Ctrl/⌘ e Shift ficam para a seleção por área). */
const isCopyKey = (ev: { altKey: boolean }) => ev.altKey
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
    for (const day of optionsRef.current.grid.days) {
      const rect = optionsRef.current.getColumn(day)?.getBoundingClientRect()
      if (rect && rect.width > 0 && clientX >= rect.left && clientX < rect.right) return day
    }
    return null
  }

  const computePreview = (session: Session, clientX: number, clientY: number): DragPreview => {
    const { activity, mode } = session
    const { rowHeight, grid } = optionsRef.current
    const { startMinutes: DAY_START, endMinutes: DAY_END } = grid
    const offset = columnOffset(session.day, clientY)
    let range: TimeRange

    if (mode === 'create' || !activity) {
      const cell = cellAtOffset(offset, rowHeight, DAY_START, DAY_END)
      const created = {
        day: session.day,
        startMinutes: Math.min(session.anchor, cell),
        endMinutes: Math.max(session.anchor, cell) + STEP,
      }
      // Na horizontal: do dia onde começou até o dia sob o ponteiro (fora das colunas, mantém os últimos dias).
      const pointerDay = dayAtX(clientX)
      const lastDays = session.last?.days ?? [session.day]
      const days =
        pointerDay === null
          ? lastDays
          : grid.days.filter((d) => d >= Math.min(session.day, pointerDay) && d <= Math.max(session.day, pointerDay))
      return { ...created, mode, valid: true, days }
    } else {
      const delta = pixelDeltaToMinutes(offset - session.originOffset, rowHeight)
      if (mode === 'move' && session.group) {
        return computeGroupPreview(session, clientX, delta)
      }
      if (mode === 'move') {
        const duration = activity.endMinutes - activity.startMinutes
        const day = dayAtX(clientX) ?? session.last?.day ?? activity.day
        const start = clamp(activity.startMinutes + delta, DAY_START, DAY_END - duration)
        range = { day, startMinutes: start, endMinutes: start + duration }
      } else if (mode === 'resize-end') {
        // Duração mínima: meia hora (ou a da atividade, se for menor: horário livre).
        const minDuration = Math.min(STEP, activity.endMinutes - activity.startMinutes)
        const end = clamp(activity.endMinutes + delta, activity.startMinutes + minDuration, DAY_END)
        range = { day: activity.day, startMinutes: activity.startMinutes, endMinutes: end }
      } else {
        const minDuration = Math.min(STEP, activity.endMinutes - activity.startMinutes)
        const start = clamp(activity.startMinutes + delta, DAY_START, activity.endMinutes - minDuration)
        range = { day: activity.day, startMinutes: start, endMinutes: activity.endMinutes }
      }
    }

    const { activities, scheduleId, scenarioId } = optionsRef.current
    const copy = mode === 'move' && session.copy
    // A cópia não pode sobrepor nem a própria original (que continua no lugar).
    const valid =
      validateActivity(activities, { ...range, scheduleId, scenarioId }, copy ? undefined : activity?.id, grid) === null
    return { ...range, mode, activityId: activity?.id, categoryId: activity?.categoryId, valid, copy }
  }

  /**
   * Movendo várias juntas: o mesmo deslocamento de dia e de horário para todas, limitado para o grupo inteiro caber no
   * período; um dia de destino fora da grade mantém o último deslocamento de dia válido.
   */
  const computeGroupPreview = (session: Session, clientX: number, rawDelta: number): DragPreview => {
    const activity = session.activity!
    const all = [activity, ...session.group!]
    const { grid, activities, scheduleId, scenarioId } = optionsRef.current
    const minStart = Math.min(...all.map((a) => a.startMinutes))
    const maxEnd = Math.max(...all.map((a) => a.endMinutes))
    const delta = clamp(rawDelta, grid.startMinutes - minStart, grid.endMinutes - maxEnd)
    const lastDayDelta = session.last ? session.last.day - activity.day : 0
    const pointerDay = dayAtX(clientX)
    let dayDelta = pointerDay === null ? lastDayDelta : pointerDay - activity.day
    if (!all.every((a) => grid.days.includes((a.day + dayDelta) as DayIndex))) dayDelta = lastDayDelta
    const place = (a: Activity) => ({
      day: (a.day + dayDelta) as DayIndex,
      startMinutes: a.startMinutes + delta,
      endMinutes: a.endMinutes + delta,
    })
    const copy = session.copy
    // Movendo: as próprias atividades do grupo não contam como conflito (saem do lugar); copiando, contam.
    const ids = new Set(all.map((a) => a.id))
    const others = copy ? activities : activities.filter((a) => !ids.has(a.id))
    const valid = all.every(
      (a) => validateActivity(others, { ...place(a), scheduleId, scenarioId }, undefined, grid) === null,
    )
    return {
      ...place(activity),
      mode: 'move',
      activityId: activity.id,
      categoryId: activity.categoryId,
      valid,
      copy,
      group: session.group!.map((a) => ({ ...place(a), activityId: a.id, categoryId: a.categoryId })),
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
      session: Omit<Session, 'pointerId' | 'originX' | 'originY' | 'moved' | 'started' | 'copy' | 'lastX' | 'lastY'>,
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
        started: false,
        copy: isCopyKey(e),
        lastX: e.clientX,
        lastY: e.clientY,
      }
      sessionRef.current = s

      /** Liga/desliga o modo cópia (Alt pressionado ou solto a qualquer momento do arraste). */
      const syncCopy = (ev: { altKey: boolean }) => {
        const copy = s.mode === 'move' && isCopyKey(ev)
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
          s.started = true
          optionsRef.current.onDragStart?.()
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
        s.copy = s.mode === 'move' && isCopyKey(ev)
        if (!s.moved) {
          if (Math.hypot(ev.clientX - s.originX, ev.clientY - s.originY) < DRAG_THRESHOLD_PX) return
          s.moved = true
          document.body.classList.add('is-dragging')
        }
        document.body.classList.toggle('is-copying', s.copy)
        autoScroll(ev.clientY)
        s.last = computePreview(s, ev.clientX, ev.clientY)
        setPreview(s.last)
        if (!s.started && !inPlace(s, s.last)) {
          s.started = true
          optionsRef.current.onDragStart?.()
        }
      }

      const onUp = (ev: PointerEvent) => {
        if (ev.pointerId !== s.pointerId) return
        const opts = optionsRef.current
        s.copy = s.mode === 'move' && isCopyKey(ev)
        const result = s.moved ? computePreview(s, ev.clientX, ev.clientY) : null
        finish()

        // Mexeu um pouco, mas a atividade não saiu do lugar: é um clique (ex.: na atividade com o popover aberto).
        if (!result || (s.activity && !s.started)) {
          // Clique sem arraste.
          if (s.mode === 'create') {
            opts.onCreate({ day: s.day, startMinutes: s.anchor, endMinutes: s.anchor + STEP }, true, [s.day])
          } else if (s.activity) {
            opts.onActivityClick(s.activity, ev.ctrlKey || ev.metaKey || ev.shiftKey)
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
        // Conflito com outras atividades não impede: quem recebe (o App) pergunta se aplica mesmo assim.
        if (s.activity && s.group && result.group) {
          const all = [s.activity, ...s.group]
          const ranges = [result, ...result.group].map(({ day, startMinutes, endMinutes }) => ({
            day,
            startMinutes,
            endMinutes,
          }))
          if (result.copy) opts.onCopyGroup(all.map((activity, i) => ({ activity, range: ranges[i] })))
          else opts.onCommitGroup(all.map((a, i) => ({ id: a.id, range: ranges[i] })))
          return
        }
        const range = { day: result.day, startMinutes: result.startMinutes, endMinutes: result.endMinutes }
        if (s.mode === 'create') {
          const { day, startMinutes, endMinutes } = result
          opts.onCreate({ day, startMinutes, endMinutes }, false, result.days ?? [day])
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
      const { rowHeight, grid } = optionsRef.current
      begin(e, {
        mode: 'create',
        day,
        anchor: cellAtOffset(offset, rowHeight, grid.startMinutes, grid.endMinutes),
        originOffset: offset,
      })
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [begin],
  )

  /**
   * Pointer down num atividade (corpo = mover; bordas = redimensionar). Mover uma das várias selecionadas leva
   * todas juntas.
   */
  const startActivityDrag = useCallback(
    (e: ReactPointerEvent, activity: Activity, mode: Exclude<DragMode, 'create'>) => {
      const { selectedIds, activities } = optionsRef.current
      const group =
        mode === 'move' && selectedIds.size > 1 && selectedIds.has(activity.id)
          ? activities.filter((a) => a.id !== activity.id && selectedIds.has(a.id))
          : []
      begin(e, {
        mode,
        day: activity.day,
        anchor: activity.startMinutes,
        originOffset: columnOffset(activity.day, e.clientY),
        activity,
        ...(group.length > 0 ? { group } : {}),
      })
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [begin],
  )

  return { preview, startCreate, startActivityDrag }
}
