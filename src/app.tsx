import {
  ChevronLeft,
  ClipboardPaste,
  Copy,
  Info,
  Settings,
  Pencil,
  Plus,
  Printer,
  Scissors,
  SquareDashedMousePointer,
  Trash2,
} from 'lucide-react'
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'motion/react'
import { TooltipButton } from './components/tooltip'
import { ActionMenu } from './components/action-menu'
import { useConfirm } from './hooks/use-confirm'
import type { MenuEntry } from './components/action-menu'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ScheduleDetails } from './components/schedule-details'
import { Legend } from './components/legend'
import { ScheduleGrid } from './components/schedule-grid'
import { ScenarioTabs } from './components/scenario-tabs'
import type { CellLocator } from './components/schedule-grid'
import { ActivityPopover } from './components/activity-popover'
import { BulkEditPopover } from './components/bulk-edit-popover'
import type { BulkEditChanges } from './components/bulk-edit-popover'
import type { ActivityFormValues } from './components/activity-popover'
import { SummaryDrawer } from './components/summary-drawer'
import { MobileHome } from './components/mobile-home'
import { MobileTabBar } from './components/mobile-tab-bar'
import { MobileSettings } from './components/mobile-settings'
import { Landing } from './landing/landing'
import { NewSchedulePage } from './components/new-schedule-page'
import { SMALL_SCREEN } from './components/drawer-styles'
import { ScheduleEditDialog } from './components/schedule-edit-dialog'
import { SettingsDialog } from './components/settings-dialog'
import type { SettingsSection } from './components/settings-dialog'
import { AppointmentPopover } from './components/appointment-popover'
import type { AppointmentValues } from './hooks/use-appointment-form'
import { AgendaPage } from './components/agenda-page'
import { ScheduleSidebar } from './components/schedule-sidebar'
import { ThemeMenu } from './components/theme-menu'
import { Logo } from './components/logo'
import {
  loadSelectedScheduleId,
  loadSummaryOpen,
  loadView,
  loadMobileScheduleOpen,
  loadTheme,
  saveMobileScheduleOpen,
  saveSelectedScheduleId,
  saveSummaryOpen,
  saveView,
  saveTheme,
  scheduleRepository,
} from './data/schedule-repository'
import { useKeyboardShortcuts } from './hooks/use-keyboard-shortcuts'
import { useMediaQuery } from './hooks/use-media-query'
import { usePresence } from './hooks/use-presence'
import { useScheduleStore } from './hooks/use-schedule-store'
import { useAppRoute } from './hooks/use-app-route'
import { useCanGoBack, useNavigate, useRouter } from '@tanstack/react-router'
import { findConflicts, fitsGrid, validateActivity } from './lib/conflict'
import { moveDraft, neighborActivity } from './lib/navigation'
import type { ArrowDirection } from './lib/navigation'
import { cn, createId } from './lib/misc'
import * as ops from './lib/operations'
import { slotKey, slotSnapshot } from './lib/agenda'
import type { DatedSlot } from './lib/agenda'
import { nextCategoryColor } from './lib/palette'
import { DAYS, DEFAULT_GRID, STEP, formatRange } from './lib/time'
import type {
  Activity,
  AppData,
  Appointment,
  Category,
  DayIndex,
  GridSettings,
  Schedule,
  Scenario,
  TimeRange,
} from './types'

/** Popover de atividade aberto: criando (com chave estável e intervalo atual) ou editando. */
type EditorState =
  | {
      mode: 'create'
      key: string
      range: TimeRange
      /** todos os dias escolhidos (vários = uma atividade em cada) */ days?: DayIndex[]
      /** bloco provisório arrastado: o formulário passa a usar este período e dias (novo objeto a cada arraste) */
      picked?: TimeRange & { days: DayIndex[] }
    }
  | {
      mode: 'edit'
      activityId: string
      /** dia/horário atual do formulário e todos os dias escolhidos (dias extras = cópias, com prévia na grade) */
      range?: TimeRange
      days?: DayIndex[]
    }
  | null
type Toast = { id: number; message: string; tone: 'info' | 'error' }

/**
 * Painel "Mais detalhes", à direita da grade (só em telas grandes; nas menores é um drawer). Card igual ao da
 * grade: branco e neutro, sem borda, canto superior esquerdo arredondado, sombra bem sutil e colado nas bordas
 * direita e de baixo da tela.
 */
const sidePanelClass =
  'theme-neutral flex w-80 shrink-0 flex-col overflow-y-auto rounded-tl-xl bg-(--theme-bg) shadow-[0_1px_3px_0_rgb(15_23_42/0.06),0_1px_2px_-1px_rgb(15_23_42/0.04)] print:hidden'

/** macOS/iOS: os atalhos usam ⌘ em vez de Ctrl (só para exibir no menu). */
const IS_MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)

/** A linha de um horário na lista da agenda (AgendaPage marca `data-slot-row`). */
function slotElement(slot: DatedSlot): Element | null {
  return document.querySelector(`[data-slot-row="${CSS.escape(slotKey(slot))}"]`)
}

export default function App() {
  /** Confirmações com o diálogo do app (no lugar do `confirm()` nativo). */
  const confirm = useConfirm()
  const { data, loaded, apply, undo, redo } = useScheduleStore(scheduleRepository)
  /** Tela pedida pela URL (TanStack Router, ver `src/router.tsx`). */
  const { route, scheduleId: routeScheduleId, scenarioId: routeScenarioId } = useAppRoute()
  const navigate = useNavigate()
  const router = useRouter()
  const canGoBack = useCanGoBack()
  /** Cronograma aberto por último (fica salvo): o da URL, quando há um; senão, o da última vez. */
  const [preferredScheduleId, setPreferredScheduleId] = useState<string | null>(loadSelectedScheduleId)
  // Abriu um cronograma pela URL: ele passa a ser o preferido (ajuste durante a renderização, sem efeito).
  if (
    route === 'schedule' &&
    routeScheduleId !== preferredScheduleId &&
    data.schedules.some((a) => a.id === routeScheduleId)
  )
    setPreferredScheduleId(routeScheduleId)
  /** Atividades selecionadas (Ctrl/⌘ ou Shift + clique adiciona ou remove da seleção). */
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(() => new Set())
  /** Dias em foco: cabeçalhos clicados (Ctrl/⌘ ou Shift acumula). Destino do Ctrl+V sem o mouse na grade. */
  const [focusedDays, setFocusedDays] = useState<ReadonlySet<DayIndex>>(() => new Set())
  /**
   * Área vazia marcada pelo botão direito (menu "Colar"/"Nova atividade"), ainda sem popover: o + abre o popover
   * de criação. (Clique ou arraste com o botão esquerdo já abre o popover direto.)
   */
  const [cellSelection, setCellSelection] = useState<TimeRange | null>(null)
  /** Menu de contexto de uma área vazia (botão direito): colar ali. */
  const [cellMenu, setCellMenu] = useState<{
    day: DayIndex
    startMinutes: number
    endMinutes: number
    x: number
    y: number
    open: boolean
  } | null>(null)
  /** Seleciona exatamente estas atividades e tira o foco de dia (e a área vazia selecionada). */
  const selectOnly = useCallback((ids: string[]) => {
    setSelectedIds(new Set(ids))
    setFocusedDays(new Set())
    setCellSelection(null)
  }, [])
  const [editor, setEditor] = useState<EditorState>(null)
  /** Último popover de atividade aberto: continua montado (fechando) até a animação de saída terminar. */
  const [closingPopover, setClosingPopover] = useState<{
    key: string
    mode: 'create' | 'edit'
    initial: ActivityFormValues
    selector: string
  } | null>(null)
  /** Tela "Novo cronograma" aberta (rota `/schedules/new`, pelo +). */
  const newScheduleOpen = route === 'new'
  /** Cronograma sendo editado (modal "Editar": nome e grade). */
  const [editScheduleId, setEditScheduleId] = useState<string | null>(null)
  const [toast, setToast] = useState<Toast | null>(null)
  /**
   * Opção do menu do cronograma que leva o foco para outro lugar ("Editar": o modal; "Excluir":
   * o diálogo de confirmação): ao fechar, o menu não devolve o foco ao gatilho.
   */
  const keepFocusFromMenuRef = useRef(false)
  /** Categoria criada a partir do popover, para ser escolhido nele automaticamente. */
  const [categoryToSelect, setCategoryToSelect] = useState<string | undefined>()
  /** Atividade copiada com Ctrl+C (área de transferência interna do app). */
  const [clipboard, setClipboard] = useState<Activity[]>([])
  /** Menu de contexto de uma atividade (botão direito), no ponto do clique. Fica guardado ao fechar (animação). */
  const [activityMenu, setActivityMenu] = useState<{ activityId: string; x: number; y: number; open: boolean } | null>(
    null,
  )
  /** Edição em grupo ("Editar" do menu com várias selecionadas): quais e a atividade clicada (onde ele se ancora). */
  const [bulkEdit, setBulkEdit] = useState<{ key: string; ids: string[]; anchorId: string } | null>(null)
  const bulkPresence = usePresence(bulkEdit)
  /** Diz qual célula está sob um ponto da tela (preenchido pela grade). */
  const cellLocatorRef = useRef<CellLocator | null>(null)
  /** Última posição do mouse, para colar onde ele está. */
  const pointerRef = useRef<{ x: number; y: number } | null>(null)
  useEffect(() => {
    const track = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') pointerRef.current = { x: e.clientX, y: e.clientY }
    }
    const forget = () => (pointerRef.current = null)
    window.addEventListener('pointermove', track)
    document.documentElement.addEventListener('pointerleave', forget)
    return () => {
      window.removeEventListener('pointermove', track)
      document.documentElement.removeEventListener('pointerleave', forget)
    }
  }, [])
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

  /**
   * Celular: no lugar da barra lateral, três abas numa barra embaixo — a agenda (`/agenda`, a página principal), a
   * lista de cronogramas (`/schedules`) e as configurações (`/settings`, no lugar do modal do desktop); tocar
   * num cronograma abre a página dele (`/schedules/$id`, sem a barra). O "voltar" do aparelho é o do navegador.
   * Desktop: a agenda ou a grade do cronograma aberto. Em `/`, abre a última tela usada (fica salva).
   */
  const mobile = useMediaQuery(SMALL_SCREEN)
  /** Tela que `/` abre: a última usada (no celular, a agenda ou, se estava num cronograma, ele). */
  const startsInSchedule = mobile ? loadMobileScheduleOpen() : loadView() === 'grid'
  /** A rota, sem `/` (vale a tela que ele abre) e sem o "Novo cronograma" (vale o que fica atrás dele). */
  const screen: 'agenda' | 'schedules' | 'schedule' | 'settings' =
    route === 'agenda' || route === 'schedules' || route === 'schedule' || route === 'settings'
      ? route
      : route === 'new'
        ? mobile
          ? 'schedules'
          : 'schedule'
        : startsInSchedule
          ? 'schedule'
          : 'agenda'
  const mobileView = screen === 'schedules' ? 'home' : screen
  /** Agenda aberta (no desktop, `/settings` abre o modal sobre a agenda). */
  const agendaShown = screen === 'agenda' || (!mobile && screen === 'settings')
  useEffect(() => {
    // Lembra a última tela, para o `/`: no celular, se estava num cronograma (qualquer outra aba conta como fora dele).
    if (mobile) {
      if (route === 'agenda' || route === 'schedules' || route === 'schedule' || route === 'settings')
        saveMobileScheduleOpen(route === 'schedule')
    } else if (route === 'agenda' || route === 'schedule') saveView(route === 'agenda' ? 'agenda' : 'grid')
  }, [route, mobile])

  /** Modal do agendamento: o horário clicado (com o agendamento dele, se já houver). */
  // Popover de agendamento: de um horário da agenda (`slot`) ou avulso novo (`slot: null`).
  const [slotDialog, setSlotDialog] = useState<{ key: string; slot: DatedSlot | null } | null>(null)
  // O popover só cuida dos horários da lista e, em telas menores, do avulso novo (no computador, ele abre no painel).
  const slotPresence = usePresence(slotDialog)

  // Se o cronograma preferido não existe mais (excluído ou desfeito), cai no primeiro.
  const schedule =
    data.schedules.find((a) => a.id === (route === 'schedule' ? routeScheduleId : preferredScheduleId)) ??
    data.schedules.find((a) => a.id === preferredScheduleId) ??
    data.schedules[0] ??
    null
  const scheduleId = schedule?.id ?? null
  /** Grade (dias e período) do cronograma aberto. */
  const grid = schedule?.grid ?? DEFAULT_GRID
  /**
   * Cenário aberto na grade: o da URL (`?scenario=`; sem ele, o principal). Se o escolhido não existe mais (excluído ou
   * desfeito), vale o principal.
   */
  const scenario = schedule
    ? ((route === 'schedule' ? schedule.scenarios.find((v) => v.id === routeScenarioId) : undefined) ??
      schedule.scenarios.find((v) => v.id === schedule.mainScenarioId) ??
      schedule.scenarios[0])
    : null
  const scenarioId = scenario?.id ?? null
  /** Aba aberta em "Mais detalhes". */

  useEffect(() => {
    if (loaded) saveSelectedScheduleId(scheduleId)
  }, [loaded, scheduleId])

  /*
   * Tema do app (família de cor do Tailwind, o mesmo para todos os cronogramas) no <html>: vale também para modais e
   * menus, que são renderizados fora da árvore do App.
   */
  const [theme, setTheme] = useState(loadTheme)
  useEffect(() => {
    const html = document.documentElement
    if (theme) html.dataset.theme = theme
    else delete html.dataset.theme
    saveTheme(theme)
  }, [theme])
  /** Modal "Gerenciar categorias" aberto (pela engrenagem; no celular, pelo menu do logo). */
  /**
   * Modal "Configurações" aberto, na seção dada: pela engrenagem (Tema), pelo botão de etiquetas do popover da atividade
   * e, no celular, pelo menu do logo (Categorias).
   */
  const [settingsSection, setSettingsSection] = useState<SettingsSection | null>(null)
  // No desktop, a rota `/settings` abre o modal (sobre a agenda); fechar volta para `/agenda`.
  const settingsPresence = usePresence(settingsSection ?? (!mobile && route === 'settings' ? 'theme' : null))
  const closeSettings = () => {
    setSettingsSection(null)
    if (route === 'settings') void navigate({ to: '/agenda', replace: true })
  }
  /** Celular: o logo (só a marca, como no desktop) no topo da lista, da agenda e das configurações. */
  const mobileLogo = <Logo className="size-9 shrink-0" />

  const scheduleActivities = useMemo(
    () => data.activities.filter((a) => a.scheduleId === scheduleId && a.scenarioId === scenarioId),
    [data.activities, scheduleId, scenarioId],
  )
  const categoryMap = useMemo(() => new Map(data.categories.map((c) => [c.id, c])), [data.categories])
  const activityCounts = useMemo(() => {
    const m = new Map<string, number>()
    for (const a of data.activities) m.set(a.scheduleId, (m.get(a.scheduleId) ?? 0) + 1)
    return m
  }, [data.activities])

  const notify = useCallback((message: string, tone: Toast['tone'] = 'info') => {
    setToast({ id: Date.now(), message, tone })
  }, [])
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 3500)
    return () => clearTimeout(timer)
  }, [toast])

  /* ---------- Atividades ---------- */

  /**
   * Conflito com atividades já criadas (ao criar, mover, esticar, copiar ou colar): em vez de impedir, lista as
   * atividades afetadas e pergunta se aplica mesmo assim. Sem conflito, resolve
   * `true` direto. `keepIds`: atividades que não contam (ex.: a própria atividade sendo movida).
   */
  const confirmOverwrite = useCallback(
    async (ranges: TimeRange[], keepIds: ReadonlySet<string> = new Set()): Promise<boolean> => {
      if (!scheduleId || !scenarioId) return false
      const { effects } = ops.overwriteRanges(data.activities, scheduleId, scenarioId, ranges, keepIds)
      if (effects.length === 0) return true
      const manyDays = new Set(effects.map((e) => e.activity.day)).size > 1
      return confirm({
        title: effects.length === 1 ? 'Conflito com outra atividade' : `Conflito com ${effects.length} atividades`,
        message: (
          <>
            <span className="block">Ao aplicar, as atividades que já estão nesse horário serão ajustadas:</span>
            <span className="mt-2 block space-y-1">
              {effects.map(({ activity: a }) => (
                <span key={a.id} className="flex items-center gap-2">
                  <span
                    aria-hidden
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: categoryMap.get(a.categoryId)?.color }}
                  />
                  <span className="min-w-0">
                    <span className="font-medium text-(--theme-text-800)">
                      {categoryMap.get(a.categoryId)?.name ?? 'Atividade'}
                    </span>{' '}
                    ({manyDays ? `${DAYS[a.day]}, ` : ''}
                    {formatRange(a.startMinutes, a.endMinutes)})
                  </span>
                </span>
              ))}
            </span>
          </>
        ),
        confirmLabel: 'Aplicar mesmo assim',
      })
    },
    [scheduleId, scenarioId, data.activities, categoryMap, confirm],
  )
  /** Receita que abre espaço para `ranges` (ver `confirmOverwrite`), para compor com a alteração num passo de desfazer. */
  const clearRanges =
    (ranges: TimeRange[], keepIds: ReadonlySet<string> = new Set()) =>
    (d: AppData): AppData =>
      scheduleId && scenarioId
        ? { ...d, activities: ops.overwriteRanges(d.activities, scheduleId, scenarioId, ranges, keepIds).activities }
        : d

  /**
   * Clique ou arraste numa área vazia: já abre o popover de criação com a área (no celular, o drawer). A área fica
   * marcada pelo bloco provisório, que não é arrastável: clicar ou arrastar por cima dele faz uma nova seleção.
   */
  const handleCreate = useCallback(
    (range: TimeRange, clicked: boolean, days: DayIndex[]) => {
      selectOnly([])
      // Clique de novo na mesma área de 30 min já selecionada: desfaz a seleção (fecha o popover).
      const same =
        clicked &&
        editor?.mode === 'create' &&
        editor.range.day === range.day &&
        editor.range.startMinutes === range.startMinutes &&
        editor.range.endMinutes === range.endMinutes
      // Arrastando na horizontal: a mesma faixa em vários dias (uma atividade em cada, como os dias do formulário).
      const multi = days.length > 1 ? { days } : {}
      setEditor(same ? null : { mode: 'create', key: createId(), range, ...multi })
    },
    [selectOnly, editor],
  )

  const handleCommit = useCallback(
    async (activityId: string, range: TimeRange) => {
      const keep = new Set([activityId])
      if (!(await confirmOverwrite([range], keep))) return
      apply((d) => ops.updateActivity(clearRanges([range], keep)(d), activityId, range))
      selectOnly([activityId])
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [apply, selectOnly, confirmOverwrite],
  )

  /** Alt + arrastar: cola uma cópia da atividade onde foi solta (a original fica no lugar). */
  const handleCopyDrop = useCallback(
    async (activity: Activity, range: TimeRange) => {
      // (a cópia pode sobrepor até a própria original, que então é ajustada)
      if (!(await confirmOverwrite([range]))) return
      const id = createId()
      apply((d) => ops.upsertActivity(clearRanges([range])(d), { ...activity, ...range, id }))
      selectOnly([id])
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [apply, selectOnly, confirmOverwrite],
  )

  /** Várias selecionadas movidas juntas (arrastando uma delas): um passo de desfazer. */
  const handleCommitGroup = useCallback(
    async (moves: { id: string; range: TimeRange }[]) => {
      const keep = new Set(moves.map((m) => m.id))
      const ranges = moves.map((m) => m.range)
      if (!(await confirmOverwrite(ranges, keep))) return
      apply((d) => moves.reduce((next, m) => ops.updateActivity(next, m.id, m.range), clearRanges(ranges, keep)(d)))
      selectOnly(moves.map((m) => m.id))
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [apply, selectOnly, confirmOverwrite],
  )

  /**
   * Bolinha de uma selecionada solta em outra: as duas trocam de lugar (ver `ops.swapPlacements`), num passo de
   * desfazer. Se não couberem na grade, avisa; se cobrirem outras atividades, pergunta antes (como ao mover).
   */
  const handleSwap = async (fromId: string, toId: string) => {
    const from = scheduleActivities.find((a) => a.id === fromId)
    const to = scheduleActivities.find((a) => a.id === toId)
    if (!from || !to) return
    const [fromRange, toRange] = ops.swapPlacements(from, to)
    if (!fitsGrid(fromRange, grid) || !fitsGrid(toRange, grid)) {
      notify('Não dá para trocar: uma delas ficaria fora do período da grade.', 'error')
      return
    }
    const keep = new Set([fromId, toId])
    const ranges = [fromRange, toRange]
    if (!(await confirmOverwrite(ranges, keep))) return
    apply((d) => ops.updateActivity(ops.updateActivity(clearRanges(ranges, keep)(d), fromId, fromRange), toId, toRange))
    notify('Atividades trocadas de lugar.')
  }

  /** Várias selecionadas arrastadas juntas com Alt: uma cópia de cada (as originais ficam no lugar). */
  const handleCopyGroup = useCallback(
    async (items: { activity: Activity; range: TimeRange }[]) => {
      const ranges = items.map((i) => i.range)
      if (!(await confirmOverwrite(ranges))) return
      const copies = items.map(({ activity, range }) => ({ ...activity, ...range, id: createId() }))
      apply((d) => {
        const cleared = clearRanges(ranges)(d)
        return { ...cleared, activities: [...cleared.activities, ...copies] }
      })
      selectOnly(copies.map((c) => c.id))
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [apply, selectOnly, confirmOverwrite],
  )

  const handleActivityClick = useCallback(
    (activity: Activity, additive: boolean) => {
      if (additive) {
        setCellSelection(null)
        // (o foco dos dias é mantido durante a seleção com Ctrl/⌘)
        // Ctrl/⌘ ou Shift + clique: adiciona ou remove da seleção, sem abrir o popover.
        setSelectedIds((prev) => {
          const next = new Set(prev)
          if (next.has(activity.id)) next.delete(activity.id)
          else next.add(activity.id)
          return next
        })
        setEditor(null)
        return
      }
      // Popover desta atividade aberto: o clique nela fecha (ela continua selecionada).
      if (editor?.mode === 'edit' && editor.activityId === activity.id) {
        setEditor(null)
        return
      }
      // Atividade já em foco (única selecionada) ou celular: o clique abre o popover (drawer) de edição.
      if (mobile) selectOnly([activity.id])
      if (mobile || (selectedIds.size === 1 && selectedIds.has(activity.id))) {
        setEditor({ mode: 'edit', activityId: activity.id })
        return
      }
      // Clique simples só seleciona (o popover abre com outro clique, o botão ✎ ou Enter).
      // Com o popover de outra atividade aberto, ele fecha.
      selectOnly([activity.id])
      setEditor(null)
    },
    [selectOnly, selectedIds, mobile, editor],
  )

  /** Abre o popover de edição da atividade (e a deixa como única selecionada). */
  const handleActivityEdit = useCallback(
    (activity: Activity) => {
      selectOnly([activity.id])
      setEditor({ mode: 'edit', activityId: activity.id })
    },
    [selectOnly],
  )

  /**
   * Botão direito numa atividade: abre o menu de ações. Se ela faz parte de uma seleção múltipla, as ações valem
   * para todas as selecionadas; senão, ela passa a ser a única selecionada. O popover aberto fecha.
   */
  const handleActivityContextMenu = useCallback(
    (activity: Activity, x: number, y: number) => {
      if (!selectedIds.has(activity.id)) selectOnly([activity.id])
      setEditor(null)
      setActivityMenu({ activityId: activity.id, x, y, open: true })
    },
    [selectOnly, selectedIds],
  )

  /** Abre o popover de criação para a área dada ("Nova atividade" do menu do botão direito). */
  const openCreate = useCallback(
    (range: TimeRange) => {
      selectOnly([])
      setEditor({ mode: 'create', key: createId(), range })
    },
    [selectOnly],
  )

  /**
   * Botão direito numa área vazia: menu com "Colar". Fora da área selecionada, a célula clicada passa a ser
   * a seleção; dentro dela, cola no início da área.
   */
  const handleCellContextMenu = useCallback(
    (cell: { day: DayIndex; startMinutes: number }, x: number, y: number) => {
      const sel = cellSelection
      const inside =
        sel !== null &&
        cell.day === sel.day &&
        cell.startMinutes >= sel.startMinutes &&
        cell.startMinutes < sel.endMinutes
      selectOnly([])
      setEditor(null)
      const area = inside ? sel : { ...cell, endMinutes: cell.startMinutes + STEP }
      setCellSelection(area)
      setCellMenu({ ...area, x, y, open: true })
    },
    [selectOnly, cellSelection],
  )

  /**
   * Clique no cabeçalho de um dia: a coluna fica em foco e todas as atividades dela são selecionadas.
   * Ctrl/⌘ ou Shift + clique acumula dias (ou tira o dia, se já estava em foco). Clicar de novo no único dia
   * em foco desfaz o foco e a seleção. Sem o mouse na grade, o Ctrl+V cola nos dias em foco.
   */
  const handleDayHeaderClick = useCallback(
    (day: DayIndex, additive: boolean) => {
      setEditor(null)
      setCellSelection(null)
      const ids = scheduleActivities.filter((a) => a.day === day).map((a) => a.id)
      const wasFocused = focusedDays.has(day)
      if (additive) {
        const days = new Set(focusedDays)
        const selection = new Set(selectedIds)
        if (wasFocused) {
          days.delete(day)
          ids.forEach((id) => selection.delete(id))
        } else {
          days.add(day)
          ids.forEach((id) => selection.add(id))
        }
        setFocusedDays(days)
        setSelectedIds(selection)
        return
      }
      if (wasFocused && focusedDays.size === 1) {
        setFocusedDays(new Set())
        setSelectedIds(new Set())
        return
      }
      setFocusedDays(new Set([day]))
      setSelectedIds(new Set(ids))
    },
    [scheduleActivities, focusedDays, selectedIds],
  )

  /**
   * Clique no canto do cabeçalho (antes do primeiro dia): todos os dias da grade em foco e todas as atividades deles
   * selecionadas. Clicar de novo, com todos já em foco, desfaz o foco e a seleção.
   */
  const handleSelectAll = useCallback(() => {
    setEditor(null)
    setCellSelection(null)
    if (grid.days.length > 0 && grid.days.every((d) => focusedDays.has(d))) {
      setFocusedDays(new Set())
      setSelectedIds(new Set())
      return
    }
    setFocusedDays(new Set(grid.days))
    setSelectedIds(new Set(scheduleActivities.filter((a) => grid.days.includes(a.day)).map((a) => a.id)))
  }, [grid.days, scheduleActivities, focusedDays])

  /** Seleção por área (Ctrl/⌘ ou Shift + arrastar na grade). */
  const handleMarqueeSelect = useCallback((ids: ReadonlySet<string>) => {
    setSelectedIds(ids)
    setCellSelection(null)
    setEditor(null)
  }, [])

  // Arrastar na grade fecha o popover aberto (ao soltar, se for uma criação, o novo abre).
  const handleGridDragStart = useCallback(() => setEditor(null), [])

  /** Exclui uma ou várias atividades (um único passo de desfazer). */
  const deleteActivities = useCallback(
    (ids: string[]) => {
      if (ids.length === 0) return
      const remove = new Set(ids)
      apply((d) => ({ ...d, activities: d.activities.filter((a) => !remove.has(a.id)) }))
      selectOnly([])
      setEditor(null)
      notify(ids.length === 1 ? 'Atividade excluída.' : `${ids.length} atividades excluídas.`)
    },
    [apply, notify, selectOnly],
  )
  const deleteActivity = useCallback((id: string) => deleteActivities([id]), [deleteActivities])

  /** Aplica a edição em grupo (categoria e/ou descrição) em todas as atividades dela, num único passo de desfazer. */
  const saveBulkEdit = (changes: BulkEditChanges) => {
    if (!bulkEdit) return
    const ids = new Set(bulkEdit.ids)
    apply((d) => ({
      ...d,
      activities: d.activities.map((a) => {
        if (!ids.has(a.id)) return a
        const next = { ...a, ...(changes.categoryId ? { categoryId: changes.categoryId } : {}) }
        if (changes.description === undefined) return next
        const { description: _old, ...rest } = next
        return changes.description ? { ...rest, description: changes.description } : rest
      }),
    }))
    setBulkEdit(null)
    notify(`${ids.size} atividades atualizadas.`)
  }

  const editingActivity = editor?.mode === 'edit' ? data.activities.find((a) => a.id === editor.activityId) : undefined
  const editorInitial: ActivityFormValues | null =
    editor?.mode === 'create'
      ? {
          ...editor.range,
          ...(editor.days ? { days: editor.days } : {}),
          categoryId: '', // nova atividade: nenhuma categoria escolhida de início
          description: '',
        }
      : editingActivity
        ? {
            day: editingActivity.day,
            startMinutes: editingActivity.startMinutes,
            endMinutes: editingActivity.endMinutes,
            categoryId: editingActivity.categoryId,
            description: editingActivity.description ?? '',
          }
        : null
  // Guarda o popover aberto (chave, modo, valores iniciais e âncora) para animar o fechamento depois.
  const openPopoverKey = editor && editorInitial ? (editor.mode === 'edit' ? editor.activityId : editor.key) : null
  if (editor && editorInitial && openPopoverKey && closingPopover?.key !== openPopoverKey) {
    setClosingPopover({
      key: openPopoverKey,
      mode: editor.mode,
      initial: editorInitial,
      selector: editor.mode === 'edit' ? `[data-activity-id="${editor.activityId}"]` : '[data-activity-draft]',
    })
  }

  const saveActivity = async (values: ActivityFormValues) => {
    if (!scheduleId || !scenarioId) return
    // Conflito com outras atividades (em qualquer dia escolhido): pergunta antes e, aplicando, abre espaço para a nova.
    const ranges = (values.days ?? [values.day]).map((day) => ({
      day,
      startMinutes: values.startMinutes,
      endMinutes: values.endMinutes,
    }))
    const keep = new Set(editingActivity ? [editingActivity.id] : [])
    if (!(await confirmOverwrite(ranges, keep))) return
    const clear = clearRanges(ranges, keep)
    // Criação em vários dias: uma atividade igual em cada dia escolhido (um único passo de desfazer).
    if (!editingActivity && values.days && values.days.length > 1) {
      const created: Activity[] = values.days.map((day) => ({
        id: createId(),
        scheduleId,
        scenarioId,
        categoryId: values.categoryId,
        day,
        startMinutes: values.startMinutes,
        endMinutes: values.endMinutes,
        ...(values.description ? { description: values.description } : {}),
      }))
      apply((d) => {
        const cleared = clear(d)
        return { ...cleared, activities: [...cleared.activities, ...created] }
      })
      selectOnly(created.map((a) => a.id))
      setEditor(null)
      notify(`${created.length} atividades criadas.`)
      return
    }
    // Edição com vários dias: a atividade vai para o dia principal e cada dia extra recebe uma cópia (um passo de desfazer).
    if (editingActivity && values.days && values.days.length > 1) {
      const updated: Activity = {
        id: editingActivity.id,
        scheduleId: editingActivity.scheduleId,
        scenarioId: editingActivity.scenarioId,
        categoryId: values.categoryId,
        day: values.day,
        startMinutes: values.startMinutes,
        endMinutes: values.endMinutes,
        ...(values.description ? { description: values.description } : {}),
      }
      const copies: Activity[] = values.days
        .filter((day) => day !== values.day)
        .map((day) => ({ ...updated, id: createId(), day }))
      apply((d) => {
        const next = ops.upsertActivity(clear(d), updated)
        return { ...next, activities: [...next.activities, ...copies] }
      })
      selectOnly([updated.id, ...copies.map((a) => a.id)])
      setEditor(null)
      notify(
        copies.length === 1
          ? 'Atividade salva e copiada para mais 1 dia.'
          : `Atividade salva e copiada para mais ${copies.length} dias.`,
      )
      return
    }
    const activity: Activity = {
      id: editingActivity?.id ?? createId(),
      scheduleId,
      scenarioId,
      categoryId: values.categoryId,
      day: values.day,
      startMinutes: values.startMinutes,
      endMinutes: values.endMinutes,
      ...(values.description ? { description: values.description } : {}),
    }
    apply((d) => ops.upsertActivity(clear(d), activity))
    selectOnly([activity.id])
    setEditor(null)
  }

  /** Categorias salvas no modal "Configurações" (seção Categorias): um passo de desfazer. */
  const saveCategories = (categories: Category[]) => {
    // (atividades de categorias excluídas saem junto; o popover avisou antes de excluir uma categoria em uso)
    apply((d) => ops.replaceCategories(d, categories))
    notify('Categorias salvas.')
  }

  /** Agenda (primeira vez): guarda quais categorias aceitam agendamentos; as outras não. */
  const saveBookable = (categoryIds: string[]) => {
    apply((d) => ({ ...d, categories: d.categories.map((c) => ({ ...c, bookable: categoryIds.includes(c.id) })) }))
    notify('Categorias da agenda salvas.')
  }

  /** Cria uma categoria direto pela busca do popover e já o escolhe na atividade. */
  const createCategory = (name: string, color = nextCategoryColor(data.categories)) => {
    const category = { id: createId(), name, color }
    apply((d) => ops.addCategory(d, category))
    setCategoryToSelect(category.id)
    notify(`Categoria “${name}” criada.`)
  }

  /* ---------- Cronogramas ---------- */

  const selectSchedule = (id: string) => {
    setPreferredScheduleId(id)
    selectOnly([])
  }
  /** Abre a grade do cronograma (rota `/schedules/$id`). */
  const openSchedule = (id: string, replace = false) => {
    selectSchedule(id)
    void navigate({ to: '/schedules/$scheduleId', params: { scheduleId: id }, replace })
  }
  /** Volta da página do cronograma (celular) para a lista: pelo histórico, se o app veio de lá. */
  const backToMobileHome = () => {
    if (canGoBack) router.history.back()
    else void navigate({ to: '/schedules', replace: true })
  }
  const openNewSchedule = () => void navigate({ to: '/schedules/new' })
  /** Fecha o "Novo cronograma" sem criar: volta para onde estava. */
  const closeNewSchedule = () => {
    if (canGoBack) router.history.back()
    else void navigate({ to: '/', replace: true })
  }

  /** Primeiro nome livre: `base`, depois `numbered(2)`, `numbered(3)`… */
  const uniqueName = (base: string, numbered = (n: number) => `${base} ${n}`) => {
    const names = new Set(data.schedules.map((a) => a.name))
    let name = base
    for (let n = 2; names.has(name); n++) name = numbered(n)
    return name
  }

  /** Cria o cronograma escolhido na tela "Novo cronograma" (nome e grade) e abre a página dele. */
  const createSchedule = ({ name, grid }: { name: string; grid: GridSettings }) => {
    const firstScenario = { id: createId(), name: 'Cenário 1' }
    const newSchedule: Schedule = {
      id: createId(),
      name: uniqueName(name),
      grid,
      scenarios: [firstScenario],
      mainScenarioId: firstScenario.id,
    }
    apply((d) => ops.upsertSchedule(d, newSchedule))
    // (no lugar do "Novo cronograma" no histórico)
    openSchedule(newSchedule.id, true)
    notify(`Cronograma “${newSchedule.name}” criado.`)
  }

  /** Nova ordem dos cronogramas (arrastando as bolinhas na barra lateral); um passo de desfazer. */
  const reorderSchedules = (ids: string[]) => {
    // O aberto continua aberto (sem preferência salva, valeria o primeiro da lista, que mudou).
    if (scheduleId) setPreferredScheduleId(scheduleId)
    apply((d) => {
      const byId = new Map(d.schedules.map((a) => [a.id, a]))
      const ordered = ids.flatMap((id) => byId.get(id) ?? [])
      // (cronogramas que não vieram na lista, por segurança, ficam no fim)
      return { ...d, schedules: [...ordered, ...d.schedules.filter((a) => !ids.includes(a.id))] }
    })
  }

  /** Cria uma cópia do cronograma (com todas as atividades) chamada "Nome (cópia)" e abre a cópia. */
  const duplicateSchedule = (source: Schedule) => {
    const copy: Schedule = {
      id: createId(),
      name: uniqueName(`${source.name} (cópia)`, (n) => `${source.name} (cópia ${n})`),
      grid: { ...source.grid, days: [...source.grid.days] },
      // (os cenários vêm de `ops.duplicateSchedule`, com outros ids)
      scenarios: [],
      mainScenarioId: '',
    }
    apply((d) => ops.duplicateSchedule(ops.upsertSchedule(d, copy), source.id, copy.id))
    // Na grade, abre a cópia; na agenda ou na lista, ela só fica marcada.
    if (screen === 'schedule') openSchedule(copy.id)
    else selectSchedule(copy.id)
    notify(`Cronograma duplicado como “${copy.name}”.`)
  }

  const removeSchedule = async (schedule: Schedule) => {
    const count = activityCounts.get(schedule.id) ?? 0
    const ok = await confirm({
      title: 'Excluir cronograma?',
      message: `O cronograma “${schedule.name}”${count ? ` e suas ${count} atividade(s) serão excluídas` : ' será excluído'}.`,
      confirmLabel: 'Excluir',
      danger: true,
    })
    if (!ok) return
    apply((d) => ops.removeSchedule(d, schedule.id))
    notify('Cronograma excluído.')
    // Celular: excluído o cronograma aberto, volta para a lista.
    // (no desktop, a rota do excluído leva a outro cronograma: ver o efeito das rotas)
    if (mobile && screen === 'schedule' && schedule.id === scheduleId) backToMobileHome()
  }

  /* ---------- Cenários ---------- */

  /** Abre o cenário do cronograma aberto na grade (a seleção e o popover são do cenário anterior: fecham). */
  const openScenario = (id: string) => {
    if (!schedule) return
    // O cenário fica na URL (`?scenario=`, sem ele o principal), sem criar outra entrada no histórico.
    void navigate({
      to: '/schedules/$scheduleId',
      params: { scheduleId: schedule.id },
      search: id === schedule.mainScenarioId ? {} : { scenario: id },
      replace: true,
    })
    selectOnly([])
    setEditor(null)
  }

  /** Novo cenário: cópia das atividades do aberto, chamado "Cenário N"; abre na grade (não vira o principal). */
  const createScenario = () => {
    if (!schedule || !scenario) return
    const names = new Set(schedule.scenarios.map((v) => v.name))
    let n = schedule.scenarios.length + 1
    while (names.has(`Cenário ${n}`)) n++
    const created: Scenario = { id: createId(), name: `Cenário ${n}` }
    apply((d) => ops.addScenario(d, schedule.id, created, scenario.id))
    openScenario(created.id)
    notify(`“${created.name}” criada como cópia de “${scenario.name}”.`)
  }

  const renameScenario = (id: string, name: string) => {
    if (!schedule) return
    apply((d) => ops.renameScenario(d, schedule.id, id, name))
  }

  /**
   * Cenário que acabou de virar o principal: a grade (remontada ao trocar de cenário) anima a estrela dele ao aparecer,
   * em vez de mostrá-la parada.
   */
  const [starPopId, setStarPopId] = useState<string | null>(null)
  /** Escolhe o cenário usado na agenda e o abre na grade, se não for o aberto (sem `?scenario=`: o principal). */
  const setMainScenario = (id: string) => {
    if (!schedule) return
    apply((d) => ops.setMainScenario(d, schedule.id, id))
    if (route === 'schedule') {
      if (scenario?.id !== id) {
        // A seleção e o popover são do cenário anterior: fecham.
        selectOnly([])
        setEditor(null)
        setStarPopId(id)
        setTimeout(() => setStarPopId((current) => (current === id ? null : current)), 800)
      }
      void navigate({ to: '/schedules/$scheduleId', params: { scheduleId: schedule.id }, search: {}, replace: true })
    }
    const name = schedule.scenarios.find((v) => v.id === id)?.name
    notify(`“${name}” agora é o cenário principal: a agenda passa a usá-lo.`)
  }

  /** Exclui o cenário (não o principal) e as atividades dele, depois de confirmar. */
  const removeScenario = async (target: Scenario) => {
    if (!schedule || target.id === schedule.mainScenarioId) return
    const count = data.activities.filter((a) => a.scheduleId === schedule.id && a.scenarioId === target.id).length
    const ok = await confirm({
      title: 'Excluir cenário?',
      message: `O cenário “${target.name}”${count ? ` e suas ${count} atividade(s) serão excluídos` : ' será excluído'}.`,
      confirmLabel: 'Excluir',
      danger: true,
    })
    if (!ok) return
    apply((d) => ops.removeScenario(d, schedule.id, target.id))
    notify('Cenário excluído.')
  }

  /* ---------- Agendas ---------- */

  /** Abre a tela da agenda (desktop: no lugar da grade; celular: a página dela). */
  const openAgenda = () => {
    selectOnly([])
    setEditor(null)
    void navigate({ to: '/agenda' })
  }

  /**
   * Salva o agendamento aberto no popover (novo ou editado). Data, hora, cronograma e categoria vêm do formulário; o que
   * não mudou mantém a cópia que o agendamento (ou o horário) já tinha — nomes e cor —, mesmo que o cronograma tenha
   * mudado depois. Mudados a data, a hora ou o cronograma, o agendamento deixa de ser de um horário e vira avulso.
   * Título, descrição e local: os do popover (opcionais vazios ficam de fora).
   */
  const saveAppointment = ({ placement, ...fields }: AppointmentValues) => {
    if (!slotDialog) return
    const { slot } = slotDialog
    const previous = slot?.appointment
    const base = previous ?? (slot ? slotSnapshot(slot) : undefined)
    const schedule = data.schedules.find((s) => s.id === placement.scheduleId)
    const category = data.categories.find((c) => c.id === placement.categoryId)
    const keepsSlot =
      !!base?.activityId &&
      base.date === placement.date &&
      base.startMinutes === placement.startMinutes &&
      base.endMinutes === placement.endMinutes &&
      base.scheduleId === placement.scheduleId
    const appointment: Appointment = {
      id: previous?.id ?? createId(),
      date: placement.date,
      startMinutes: placement.startMinutes,
      endMinutes: placement.endMinutes,
      ...(base?.scheduleId === placement.scheduleId && base.scheduleName
        ? { scheduleId: base.scheduleId, scheduleName: base.scheduleName }
        : schedule
          ? { scheduleId: schedule.id, scheduleName: schedule.name }
          : {}),
      ...(base?.categoryId === placement.categoryId && base.categoryName
        ? { categoryId: base.categoryId, categoryName: base.categoryName, categoryColor: base.categoryColor }
        : category
          ? { categoryId: category.id, categoryName: category.name, categoryColor: category.color }
          : {}),
      ...(keepsSlot ? { activityId: base.activityId } : {}),
      ...fields,
    }
    apply((d) => ops.upsertAppointment(d, appointment))
    setSlotDialog(null)
    notify(previous ? 'Agendamento salvo.' : 'Agendado.')
  }

  const deleteAppointment = (appointment: Appointment) => {
    apply((d) => ops.removeAppointment(d, appointment.id))
    setSlotDialog(null)
    notify('Agendamento excluído.')
  }

  /** Opções de um cronograma: menu da bolinha dele (sidebar) e do ⋯ na lista do celular. */
  const scheduleActions = (target: Schedule): MenuEntry[] => {
    const current = target.id === scheduleId
    return [
      {
        // Nome e grade (dias e período), num modal.
        label: 'Editar',
        icon: <Pencil size={15} />,
        onSelect: () => {
          keepFocusFromMenuRef.current = true // o foco vai para o modal
          setEditScheduleId(target.id)
        },
      },
      { label: 'Duplicar', icon: <Copy size={15} />, onSelect: () => duplicateSchedule(target) },
      {
        label: 'Imprimir',
        icon: <Printer size={15} />,
        onSelect: () => {
          // Outro cronograma: abre-o primeiro e imprime depois que a página dele for desenhada.
          // (na agenda ou na lista, a grade só existe na página do cronograma)
          if (!current || screen !== 'schedule') openSchedule(target.id)
          requestAnimationFrame(() => requestAnimationFrame(() => window.print()))
        },
      },
      'separator',
      {
        label: 'Excluir',
        icon: <Trash2 size={15} />,
        onSelect: () => {
          keepFocusFromMenuRef.current = true // o foco vai para o diálogo de confirmação
          void removeSchedule(target)
        },
        danger: true,
      },
    ]
  }

  /** Ao fechar o menu do cronograma: devolve o foco ao gatilho, menos ao renomear ou excluir (ver o ref acima). */
  const scheduleMenuFinalFocus = () => {
    const keep = !keepFocusFromMenuRef.current
    keepFocusFromMenuRef.current = false
    return keep
  }

  /** Popover de atividade (criar ou editar), ao lado da atividade. */
  const renderActivityForm = () =>
    editor &&
    editorInitial && (
      <ActivityPopover
        key={editor.mode === 'edit' ? editor.activityId : editor.key}
        mode={editor.mode}
        initial={editorInitial}
        categories={data.categories}
        grid={grid}
        // Só a grade impede salvar; conflito com outras atividades vira um aviso (ao salvar, pergunta se aplica).
        validate={(range) =>
          scheduleId && scenarioId ? validateActivity([], { ...range, scheduleId, scenarioId }, undefined, grid) : null
        }
        countConflicts={(range) =>
          scheduleId && scenarioId
            ? findConflicts(scheduleActivities, { ...range, scheduleId, scenarioId }, editingActivity?.id).length
            : 0
        }
        onSave={saveActivity}
        onDelete={editingActivity ? () => deleteActivity(editingActivity.id) : undefined}
        onClose={() => setEditor(null)}
        getAnchor={() =>
          document.querySelector(
            editor.mode === 'edit' ? `[data-activity-id="${editor.activityId}"]` : '[data-activity-draft]',
          )
        }
        onManageCategories={() => setSettingsSection('categories')}
        onCreateCategory={createCategory}
        selectCategoryId={categoryToSelect}
        pickedRange={editor.mode === 'create' ? editor.picked : undefined}
        onRangeChange={(range, days) => setEditor((e) => (e && e.mode === editor.mode ? { ...e, range, days } : e))}
      />
    )

  /** "Mais detalhes" do cronograma aberto (painel ao lado da grade e drawer do celular). */
  const detailsProps = schedule &&
    scenarioId && {
      scenarioId,
      days: schedule.grid.days,
      activities: data.activities.filter((a) => a.scheduleId === schedule.id),
      categories: data.categories,
    }

  /** À direita do nome do cronograma: liga/desliga o painel "Mais detalhes" (ativo enquanto ele está aberto). */
  const toolbar = (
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
  )

  /* ---------- Seleção, copiar e colar ---------- */

  /** Atividades em foco: a aberta no popover, ou as selecionadas (no cronograma atual). */
  const targetIds = (): string[] => {
    const ids = editor?.mode === 'edit' ? [editor.activityId] : [...selectedIds]
    return ids.filter((id) => scheduleActivities.some((a) => a.id === id))
  }

  const copyActivities = (targets: string[] = targetIds()) => {
    const ids = new Set(targets)
    const copied = scheduleActivities.filter((a) => ids.has(a.id))
    if (copied.length === 0) return
    setClipboard(copied)
    notify(copied.length === 1 ? 'Atividade copiada.' : `${copied.length} atividades copiadas.`)
  }

  /** Recortar: copia e exclui (um único passo de desfazer); o Ctrl+V cola depois onde estiver o mouse. */
  const cutActivities = (targets: string[] = targetIds()) => {
    const ids = new Set(targets)
    const cut = scheduleActivities.filter((a) => ids.has(a.id))
    if (cut.length === 0) return
    setClipboard(cut)
    apply((d) => ({ ...d, activities: d.activities.filter((a) => !ids.has(a.id)) }))
    selectOnly([])
    setEditor(null)
    notify(cut.length === 1 ? 'Atividade recortada.' : `${cut.length} atividades recortadas.`)
  }

  /**
   * Cola as atividades copiadas mantendo as posições relativas entre elas: o canto superior esquerdo
   * do grupo vai para a célula sob o mouse; fora da grade, logo depois do grupo original.
   */
  const pasteActivities = async (at?: { day: DayIndex; startMinutes: number }) => {
    if (!schedule || !scenarioId) return
    if (clipboard.length === 0) {
      notify('Nada para colar. Selecione uma atividade e use Ctrl+C.', 'error')
      return
    }
    const items = clipboard.filter((a) => data.categories.some((c) => c.id === a.categoryId))
    if (items.length === 0) {
      notify('A categoria das atividades copiadas foi excluída.', 'error')
      return
    }
    // Destino: a célula sob o mouse; senão os dias em foco (mantendo os horários); senão, logo depois.
    const pointer = pointerRef.current
    const cell = at ?? (pointer ? (cellLocatorRef.current?.(pointer.x, pointer.y) ?? null) : null)
    const minStart = Math.min(...items.map((a) => a.startMinutes))
    const singleDay = items.every((a) => a.day === items[0].day)
    const focused = [...focusedDays].sort((a, b) => a - b)
    // Atividades de um único dia são replicadas em cada dia em foco; um grupo de vários dias
    // usa o primeiro dia em foco como referência.
    const targets: ({ day: DayIndex; startMinutes: number } | null)[] = cell
      ? [cell]
      : focused.length > 0
        ? (singleDay ? focused : focused.slice(0, 1)).map((day) => ({ day, startMinutes: minStart }))
        : [null]
    const placements: ops.Placement[] = []
    let source: Activity[] = []
    for (const target of targets) {
      // Valida contra as atividades existentes e as já colocadas nos outros dias em foco.
      const existing = [
        ...data.activities,
        ...placements.map((p, i) => ({ ...source[i], ...p, scheduleId: schedule.id, scenarioId })),
      ]
      // Com um destino, sobrepor outras atividades é permitido (pergunta abaixo); sem destino, procura um horário livre.
      const placed = ops.placeGroup(existing, schedule.id, scenarioId, items, target, schedule.grid, target !== null)
      if (!placed) {
        notify(
          !target
            ? 'Não há horário livre logo depois das originais.'
            : targets.length > 1
              ? `Não cabe em ${DAYS[target.day]}: dia indisponível ou fora do período.`
              : 'Não cabe aqui: dia indisponível ou fora do período.',
          'error',
        )
        return
      }
      placements.push(...placed)
      source = [...source, ...items]
    }
    const copies: Activity[] = source.map((a, i) => ({
      ...a,
      ...placements[i],
      id: createId(),
      scheduleId: schedule.id,
      scenarioId,
    }))
    const ranges = copies.map(({ day, startMinutes, endMinutes }) => ({ day, startMinutes, endMinutes }))
    if (!(await confirmOverwrite(ranges))) return
    apply((d) => {
      const cleared = clearRanges(ranges)(d)
      return { ...cleared, activities: [...cleared.activities, ...copies] }
    })
    setEditor(null)
    selectOnly(copies.map((c) => c.id))
    const first = copies[0]
    notify(
      copies.length === 1
        ? `Atividade colada em ${DAYS[first.day]}, ${formatRange(first.startMinutes, first.endMinutes)}.`
        : `${copies.length} atividades coladas.`,
    )
  }

  /**
   * Setas: vai para a atividade vizinha (↑/↓ no mesmo dia, ←/→ no dia ao lado), seleciona e foca o bloco (Enter
   * edita). Parte da atividade focada (ou da última selecionada); sem nenhuma, começa pela primeira. Shift soma à
   * seleção. Com o popover de edição aberto, as setas não navegam.
   */
  const navigateActivities = (direction: ArrowDirection, extend: boolean): boolean => {
    if (mobile) return false
    // Área de nova atividade (popover de criação aberto, ou área marcada pelo botão direito): as setas a movem
    // (Shift + ↑/↓ muda o fim). O popover acompanha, como ao arrastar o bloco provisório.
    if (editor?.mode === 'create') {
      const moved = moveDraft(editor.range, editor.days ?? [editor.range.day], grid, direction, extend)
      if (!moved) return true
      setEditor({
        ...editor,
        range: moved.range,
        days: moved.days.length > 1 ? moved.days : undefined,
        picked: { ...moved.range, days: moved.days },
      })
      return true
    }
    if (editor) return false
    if (cellSelection) {
      const moved = moveDraft(cellSelection, [cellSelection.day], grid, direction, extend)
      if (moved) setCellSelection(moved.range)
      return true
    }
    const focused = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>('[data-activity-id]')
    const focusedId = focused?.dataset.activityId
    const currentId = focusedId && selectedIds.has(focusedId) ? focusedId : ([...selectedIds].at(-1) ?? null)
    const next = neighborActivity(scheduleActivities, grid.days, currentId, direction)
    if (!next) return false
    if (extend) {
      setSelectedIds((prev) => {
        const ids = new Set(prev)
        ids.delete(next.id) // reinsere no fim: passa a ser a "última" (ponto de partida da próxima seta)
        ids.add(next.id)
        return ids
      })
    } else selectOnly([next.id])
    requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>(`[data-activity-id="${CSS.escape(next.id)}"]`)
      el?.focus({ preventScroll: true })
      el?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    })
    return true
  }

  // Os atalhos ficam ativos com o popover de atividade aberto (ele não é modal);
  // só os modais (grade, tela de novo cronograma) os desligam. Com a landing (nenhum cronograma), continuam ativos:
  // o Ctrl+Z desfaz a exclusão do último. Na landing aberta por `/landing` (com cronogramas), ficam desligados.
  // Em campos de texto/seleção as teclas mantêm o comportamento normal (ver useKeyboardShortcuts).
  useKeyboardShortcuts({
    enabled:
      editScheduleId === null && !newScheduleOpen && !slotDialog && !(route === 'landing' && data.schedules.length > 0),
    onUndo: undo,
    onRedo: redo,
    onDelete: () => {
      if (agendaShown) return
      if (editor?.mode === 'create') {
        setEditor(null) // descarta a atividade que estava sendo criada
        return
      }
      deleteActivities(targetIds())
    },
    // Com o popover aberto, Esc só o fecha (a seleção continua).
    onEscape: () => {
      if (!editor) selectOnly([])
    },
    // Na agenda não há grade: copiar, recortar, colar e as setas não fazem nada.
    onCopy: () => !agendaShown && copyActivities(),
    onCut: () => !agendaShown && cutActivities(),
    onPaste: () => !agendaShown && pasteActivities(),
    onArrow: (direction, extend) => !agendaShown && navigateActivities(direction, extend),
  })

  /* ---------- Menu de contexto da atividade ---------- */

  const menuActivity = activityMenu && scheduleActivities.find((a) => a.id === activityMenu.activityId)
  // Ações sobre a seleção inteira quando a atividade clicada faz parte dela; senão, só sobre ela.
  const menuTargets = menuActivity
    ? selectedIds.has(menuActivity.id) && selectedIds.size > 1
      ? scheduleActivities.filter((a) => selectedIds.has(a.id)).map((a) => a.id)
      : [menuActivity.id]
    : []
  const shortcut = (key: string) => (
    <kbd className="font-sans text-xs text-(--theme-text-400)">{IS_MAC ? `⌘${key}` : `Ctrl+${key}`}</kbd>
  )
  const activityMenuItems: MenuEntry[] = menuActivity
    ? [
        ...(menuTargets.length === 1
          ? [
              { label: 'Editar', icon: <Pencil size={15} />, onSelect: () => handleActivityEdit(menuActivity) },
              'separator' as const,
            ]
          : [
              // Várias: muda a categoria e/ou a descrição de todas de uma vez.
              {
                label: `Editar ${menuTargets.length} atividades`,
                icon: <Pencil size={15} />,
                onSelect: () => {
                  setEditor(null)
                  setBulkEdit({ key: createId(), ids: menuTargets, anchorId: menuActivity.id })
                },
              },
              'separator' as const,
            ]),
        {
          label: 'Recortar',
          icon: <Scissors size={15} />,
          trailing: shortcut('X'),
          onSelect: () => cutActivities(menuTargets),
        },
        {
          label: 'Copiar',
          icon: <Copy size={15} />,
          trailing: shortcut('C'),
          onSelect: () => copyActivities(menuTargets),
        },
        {
          label: 'Colar',
          icon: <ClipboardPaste size={15} />,
          trailing: shortcut('V'),
          disabled: clipboard.length === 0,
          // Cola logo depois da atividade clicada (no mesmo dia).
          onSelect: () => pasteActivities({ day: menuActivity.day, startMinutes: menuActivity.endMinutes }),
        },
        'separator',
        // Várias selecionadas: desfaz a seleção (o mesmo que o Esc).
        ...(menuTargets.length > 1
          ? [
              {
                label: 'Remover seleção',
                icon: <SquareDashedMousePointer size={15} />,
                trailing: <kbd className="font-sans text-xs text-(--theme-text-400)">Esc</kbd>,
                onSelect: () => selectOnly([]),
              },
              'separator' as const,
            ]
          : []),
        {
          label: menuTargets.length === 1 ? 'Excluir' : `Excluir ${menuTargets.length} atividades`,
          icon: <Trash2 size={15} />,
          danger: true,
          onSelect: () => deleteActivities(menuTargets),
        },
      ]
    : []

  // Modais que continuam montados enquanto animam a saída.
  // (se o cronograma deixar de existir com o modal aberto, ele fecha)
  const editSchedule = data.schedules.find((a) => a.id === editScheduleId) ?? null
  const editPresence = usePresence(editSchedule)
  // Sem nenhum cronograma, ela abre pelo "Criar cronograma" da landing (e o Cancelar volta para a landing).
  const newSchedulePresence = usePresence(newScheduleOpen)
  /**
   * Sem nenhum cronograma (primeiro acesso, ou todos excluídos): a landing page no lugar do app. Os atalhos continuam
   * valendo (o Ctrl+Z desfaz a exclusão do último cronograma e volta para o app). Em `/landing`, ela aparece sempre.
   */
  const hasSchedules = data.schedules.length > 0
  const showLanding = loaded && (!hasSchedules || route === 'landing')

  /**
   * URLs que não abrem uma tela por si: `/` (com cronogramas) vai para a última tela usada; `/schedules` no desktop,
   * para a grade; um cronograma que não existe (excluído), para outro (celular: a lista); endereço desconhecido, ou
   * qualquer tela sem cronogramas (fora o "Novo cronograma"), para `/` (a landing). Sempre no lugar da entrada atual.
   */
  const firstScheduleId = data.schedules[0]?.id
  const routeScheduleExists = data.schedules.some((a) => a.id === routeScheduleId)
  useEffect(() => {
    if (!loaded) return
    const toSchedule = (id: string) =>
      void navigate({ to: '/schedules/$scheduleId', params: { scheduleId: id }, replace: true })
    if (!firstScheduleId) {
      if (route !== 'index' && route !== 'new' && route !== 'landing') void navigate({ to: '/', replace: true })
    } else if (route === 'unknown') void navigate({ to: '/', replace: true })
    else if (route === 'index') {
      if (startsInSchedule && scheduleId) toSchedule(scheduleId)
      else void navigate({ to: '/agenda', replace: true })
    } else if (route === 'schedules' && !mobile && scheduleId) toSchedule(scheduleId)
    else if (route === 'schedule' && !routeScheduleExists) {
      if (mobile) void navigate({ to: '/schedules', replace: true })
      else if (scheduleId) toSchedule(scheduleId)
    }
  }, [loaded, route, mobile, firstScheduleId, routeScheduleExists, startsInSchedule, scheduleId, navigate])

  if (!loaded) {
    return <div className="grid min-h-dvh place-items-center text-(--theme-text-500)">Carregando…</div>
  }

  return (
    <div className="flex h-dvh flex-col bg-(--theme-bg) transition-colors print:h-auto print:transition-none">
      {showLanding ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <Landing
            onCreate={openNewSchedule}
            themeMenu={<ThemeMenu value={theme} onChange={setTheme} />}
            onOpenApp={hasSchedules ? () => void navigate({ to: '/' }) : undefined}
          />
        </div>
      ) : (
        <div className="flex min-h-0 flex-1">
          {mobile && mobileView === 'settings' ? (
            <MobileSettings
              theme={theme}
              onThemeChange={setTheme}
              categories={data.categories}
              activities={data.activities}
              onSaveCategories={saveCategories}
              headerStart={mobileLogo}
            />
          ) : mobile && mobileView === 'home' ? (
            <MobileHome
              schedules={data.schedules}
              activities={ops.mainActivities(data)}
              selectedId={scheduleId}
              onOpen={(id) => {
                openSchedule(id)
              }}
              onCreate={openNewSchedule}
              scheduleActions={scheduleActions}
              onReorder={reorderSchedules}
              headerStart={mobileLogo}
            />
          ) : (
            <>
              {/* No celular a barra lateral dá lugar à página inicial (MobileHome). */}
              {!mobile && (
                <ScheduleSidebar
                  schedules={data.schedules}
                  // Na agenda nenhuma bolinha fica marcada; clicar numa volta para a grade dela.
                  selectedId={agendaShown ? null : scheduleId}
                  onSelect={(id) => {
                    openSchedule(id)
                  }}
                  onCreate={openNewSchedule}
                  scheduleActions={scheduleActions}
                  menuFinalFocus={scheduleMenuFinalFocus}
                  onReorder={reorderSchedules}
                  themeMenu={
                    // Engrenagem no fim da barra lateral: abre o modal "Configurações".
                    <TooltipButton
                      onClick={() => setSettingsSection('theme')}
                      content="Configurações"
                      side="right"
                      aria-label="Configurações"
                      aria-pressed={!!settingsSection}
                      className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-(--theme-text-500) outline-none hover:bg-white hover:text-(--theme-icon) focus-visible:ring-2 focus-visible:ring-(--theme-icon) aria-pressed:bg-white aria-pressed:text-(--theme-icon) print:hidden"
                    >
                      <Settings size={18} />
                    </TooltipButton>
                  }
                  agendaActive={agendaShown}
                  onOpenAgenda={openAgenda}
                />
              )}
              {/*
              Desktop: a grade (e o painel "Mais detalhes") não encostam na direita nem embaixo — 12px de espaço, cantos arredondados.
            */}
              <div className={cn('flex min-h-0 min-w-0 flex-1 flex-col lg:flex-row print:p-0', !mobile && 'pr-3 pb-3')}>
                {agendaShown ? (
                  <AgendaPage
                    data={data}
                    activeSlotKey={slotDialog?.slot ? slotKey(slotDialog.slot) : null}
                    onNewAppointment={() =>
                      // De novo no botão com o popover do avulso aberto: fecha.
                      setSlotDialog((open) => (open && !open.slot ? null : { key: createId(), slot: null }))
                    }
                    newAppointmentOpen={!!slotDialog && !slotDialog.slot}
                    onSaveBookable={saveBookable}
                    onManageCategories={() => setSettingsSection('categories')}
                    onOpenSlot={(slot) =>
                      // Clicar de novo no horário aberto fecha o popover.
                      setSlotDialog((open) =>
                        open?.slot && slotKey(open.slot) === slotKey(slot) ? null : { key: createId(), slot },
                      )
                    }
                    headerStart={mobile ? mobileLogo : undefined}
                  />
                ) : (
                  /* Grade */
                  <main className="flex min-h-0 min-w-0 flex-1 flex-col">
                    {schedule ? (
                      <>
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
                              onClick={backToMobileHome}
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
                          <div className="flex justify-end">{toolbar}</div>
                        </div>
                        <div className="flex min-h-0 flex-1 flex-col gap-3 lg:flex-row">
                          <ScheduleGrid
                            key={`${schedule.id}|${scenarioId}`}
                            scheduleId={schedule.id}
                            scenarioId={scenarioId!}
                            activities={scheduleActivities}
                            categories={categoryMap}
                            grid={grid}
                            selectedIds={selectedIds}
                            onCreate={handleCreate}
                            onCommit={handleCommit}
                            onCopy={handleCopyDrop}
                            onCommitGroup={handleCommitGroup}
                            onCopyGroup={handleCopyGroup}
                            roundedBottom={!mobile}
                            footer={
                              scenario && (
                                <ScenarioTabs
                                  scenarios={schedule.scenarios}
                                  mainScenarioId={schedule.mainScenarioId}
                                  activeId={scenario.id}
                                  onOpen={openScenario}
                                  onCreate={createScenario}
                                  onSetMain={setMainScenario}
                                  onRename={renameScenario}
                                  onRemove={removeScenario}
                                  popStarId={starPopId}
                                />
                              )
                            }
                            onActivityClick={handleActivityClick}
                            onActivityEdit={handleActivityEdit}
                            onActivityContextMenu={handleActivityContextMenu}
                            onCellContextMenu={handleCellContextMenu}
                            // Arrastar na grade (criar em outra hora, mover, esticar) fecha o popover aberto: ele anima a
                            // saída no lugar, e o novo (se for criação) entra ao soltar.
                            onDragStart={handleGridDragStart}
                            draft={editor?.mode === 'create' ? editor.range : cellSelection}
                            draftDays={editor?.mode === 'create' ? editor.days : undefined}
                            editingId={editor?.mode === 'edit' ? editor.activityId : undefined}
                            editCopies={
                              editor?.mode === 'edit' && editor.range && editor.days
                                ? { range: editor.range, days: editor.days }
                                : undefined
                            }
                            onDraftAdd={
                              editor?.mode !== 'create' && cellSelection ? () => openCreate(cellSelection) : undefined
                            }
                            cellLocatorRef={cellLocatorRef}
                            onDayHeaderClick={handleDayHeaderClick}
                            onSelectAll={handleSelectAll}
                            focusedDays={focusedDays}
                            sidePanelOpen={summaryOpen && !compactSummary}
                            onMarqueeSelect={handleMarqueeSelect}
                            onSwap={handleSwap}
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
                                transition={
                                  reduceMotion ? { duration: 0 } : { duration: 0.28, ease: [0.32, 0.72, 0, 1] }
                                }
                              >
                                <aside
                                  // No desktop o painel não encosta na direita nem embaixo: todos os cantos arredondados.
                                  className={cn(sidePanelClass, !mobile && 'rounded-xl')}
                                  aria-label="Mais detalhes"
                                >
                                  {detailsProps && (
                                    <ScheduleDetails
                                      {...detailsProps}
                                      // Cabeçalho no mesmo padrão do cabeçalho dos dias da grade (altura, texto e linha de baixo).
                                      headerClassName="sticky top-0 z-10 shrink-0 bg-(--theme-bg)"
                                      panelClassName="p-4"
                                    />
                                  )}
                                </aside>
                              </motion.div>
                            )}
                          </AnimatePresence>
                          {compactSummary && (
                            <SummaryDrawer open={summaryDrawerOpen} onOpenChange={setSummaryDrawerOpen}>
                              {detailsProps && (
                                <ScheduleDetails {...detailsProps} headerClassName="-mx-5 px-5" panelClassName="pt-4" />
                              )}
                            </SummaryDrawer>
                          )}
                        </div>
                        {/* Legenda só na impressão */}
                        <div className="mt-3 hidden print:block">
                          <Legend categories={data.categories} />
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="grid flex-1 place-items-center border-t border-(--theme-border) p-10 text-center">
                          <div>
                            <p className="font-medium text-(--theme-text-800)">Nenhum cronograma criado</p>
                            <button type="button" onClick={openNewSchedule} className="btn btn-primary mt-3">
                              <Plus size={16} /> Novo cronograma
                            </button>
                          </div>
                        </div>
                      </>
                    )}
                  </main>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* Celular: abas da agenda, da lista de cronogramas e das configurações (some na página de um cronograma). */}
      {!showLanding && mobile && mobileView !== 'schedule' && (
        <MobileTabBar
          value={mobileView}
          onChange={(tab) =>
            void navigate({ to: tab === 'agenda' ? '/agenda' : tab === 'home' ? '/schedules' : '/settings' })
          }
        />
      )}

      {/* Menu de contexto da atividade (botão direito), aberto no ponto do clique. */}
      {activityMenu && (
        <ActionMenu
          open={activityMenu.open && !!menuActivity}
          onOpenChange={(open) => !open && setActivityMenu((m) => m && { ...m, open: false })}
          heading={menuTargets.length > 1 ? `${menuTargets.length} atividades` : undefined}
          items={activityMenuItems}
          anchor={{ getBoundingClientRect: () => new DOMRect(activityMenu.x, activityMenu.y, 0, 0) }}
        />
      )}

      {/* Menu de contexto de uma área vazia (botão direito): colar ali. */}
      {cellMenu && (
        <ActionMenu
          open={cellMenu.open}
          onOpenChange={(open) => !open && setCellMenu((m) => m && { ...m, open: false })}
          items={[
            {
              label: 'Nova atividade',
              icon: <Plus size={15} />,
              onSelect: () =>
                openCreate({ day: cellMenu.day, startMinutes: cellMenu.startMinutes, endMinutes: cellMenu.endMinutes }),
            },
            {
              label: 'Colar',
              icon: <ClipboardPaste size={15} />,
              trailing: shortcut('V'),
              disabled: clipboard.length === 0,
              onSelect: () => pasteActivities({ day: cellMenu.day, startMinutes: cellMenu.startMinutes }),
            },
          ]}
          anchor={{ getBoundingClientRect: () => new DOMRect(cellMenu.x, cellMenu.y, 0, 0) }}
        />
      )}

      {/* Popover de atividade. Ao fechar, o último continua montado (mesma chave, no mesmo lugar)
          enquanto anima a saída. */}
      {editor && editorInitial
        ? renderActivityForm()
        : closingPopover && (
            <ActivityPopover
              key={closingPopover.key}
              open={false}
              onClosed={() => setClosingPopover(null)}
              mode={closingPopover.mode}
              initial={closingPopover.initial}
              categories={data.categories}
              grid={grid}
              validate={() => null}
              onSave={() => {}}
              onClose={() => {}}
              getAnchor={() => document.querySelector(closingPopover.selector)}
              onManageCategories={() => {}}
              onCreateCategory={() => {}}
            />
          )}

      {/* Edição em grupo (várias atividades): categoria e/ou descrição de todas de uma vez. */}
      {bulkPresence.shown && (
        <BulkEditPopover
          key={bulkPresence.shown.key}
          open={bulkPresence.open}
          onClosed={bulkPresence.onClosed}
          activities={data.activities.filter((a) => bulkPresence.shown!.ids.includes(a.id))}
          categories={data.categories}
          onSave={saveBulkEdit}
          onClose={() => setBulkEdit(null)}
          getAnchor={() => document.querySelector(`[data-activity-id="${bulkPresence.shown!.anchorId}"]`)}
          onManageCategories={() => setSettingsSection('categories')}
          onCreateCategory={createCategory}
          selectCategoryId={categoryToSelect}
        />
      )}

      {/* Popover de agendamento (no centro da tela, com o topo no topo da linha do horário). */}
      {slotPresence.shown && (
        <AppointmentPopover
          key={slotPresence.shown.key}
          open={slotPresence.open}
          onClosed={slotPresence.onClosed}
          getAnchor={() => {
            const shownSlot = slotPresence.shown!.slot
            return shownSlot ? slotElement(shownSlot) : document.querySelector('[data-new-appointment]')
          }}
          schedules={data.schedules}
          categories={data.categories}
          slot={slotPresence.shown.slot}
          onSave={saveAppointment}
          onDelete={
            slotPresence.shown.slot?.appointment
              ? () => deleteAppointment(slotPresence.shown!.slot!.appointment!)
              : undefined
          }
          onClose={() => setSlotDialog(null)}
        />
      )}

      {/* Modais */}
      {settingsPresence.shown && (
        <SettingsDialog
          open={settingsPresence.open}
          onClosed={settingsPresence.onClosed}
          initialSection={settingsPresence.shown}
          theme={theme}
          onThemeChange={setTheme}
          categories={data.categories}
          activities={data.activities}
          onSaveCategories={(next) => {
            saveCategories(next)
            // Aberto pelo popover da atividade: a última categoria criada passa a ser a escolhida nele.
            const created = next.filter((c) => !data.categories.some((old) => old.id === c.id)).at(-1)
            if (created && (editor || bulkEdit)) setCategoryToSelect(created.id)
          }}
          onClose={closeSettings}
        />
      )}
      {editPresence.shown && (
        <ScheduleEditDialog
          key={editPresence.shown.id}
          open={editPresence.open}
          onClosed={editPresence.onClosed}
          name={editPresence.shown.name}
          grid={editPresence.shown.grid}
          activities={data.activities.filter((a) => a.scheduleId === editPresence.shown?.id)}
          onClose={() => setEditScheduleId(null)}
          onSave={(name, next) => {
            const id = editPresence.shown?.id
            if (id)
              apply((d) =>
                ops.applyScheduleGrid(
                  { ...d, schedules: d.schedules.map((a) => (a.id === id ? { ...a, name } : a)) },
                  id,
                  next,
                ),
              )
            setEditScheduleId(null)
            notify('Cronograma salvo.')
          }}
        />
      )}

      {/* Com algo para desfazer (acabou de excluir o último), o campo não recebe o foco, para o Ctrl+Z desfazer. */}
      {newSchedulePresence.shown && (
        <NewSchedulePage
          open={newSchedulePresence.open}
          onClosed={newSchedulePresence.onClosed}
          onCreate={createSchedule}
          onCancel={closeNewSchedule}
        />
      )}

      {/*
          Toast: entra subindo e aparecendo, sai descendo e sumindo. Um novo toast substitui o anterior (o velho sai
          enquanto o novo entra). Com "reduzir movimento" no sistema, só o fade.
       */}
      <MotionConfig reducedMotion="user">
        <AnimatePresence>
          {toast && (
            <motion.div
              key={toast.id}
              role="status"
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98, transition: { duration: 0.15, ease: 'easeIn' } }}
              transition={{ type: 'spring', duration: 0.35, bounce: 0.25 }}
              className={cn(
                'fixed left-1/2 z-60 -translate-x-1/2 rounded-lg px-4 py-2.5 text-sm font-medium shadow-lg print:hidden',
                'bottom-4',
                toast.tone === 'error' ? 'bg-red-600 text-white' : 'bg-slate-900 text-white',
              )}
            >
              {toast.message}
            </motion.div>
          )}
        </AnimatePresence>
      </MotionConfig>
    </div>
  )
}
