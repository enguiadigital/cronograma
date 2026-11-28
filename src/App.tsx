import { ChevronLeft, ClipboardPaste, Clock, Copy, Pencil, Plus, Printer, Scissors, Trash2 } from 'lucide-react'
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'motion/react'
import { TooltipButton } from './components/Tooltip'
import { ActionMenu } from './components/ActionMenu'
import { useConfirm } from './hooks/useConfirm'
import type { MenuEntry } from './components/ActionMenu'
import { EditableTitle } from './components/EditableTitle'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { HoursSummary } from './components/HoursSummary'
import { Legend } from './components/Legend'
import { AgendaGrid } from './components/AgendaGrid'
import type { CellLocator } from './components/AgendaGrid'
import { ActivityPopover } from './components/ActivityPopover'
import type { ActivityFormValues } from './components/ActivityPopover'
import { HoursDrawer } from './components/HoursDrawer'
import { MobileHome } from './components/MobileHome'
import { SMALL_SCREEN } from './components/drawerStyles'
import { SettingsDialog } from './components/SettingsDialog'
import { AgendaSidebar } from './components/AgendaSidebar'
import { NewSchedulePage } from './components/NewSchedulePage'
import { ScheduleSwitcher } from './components/ScheduleSwitcher'
import {
  loadSelectedAgendaId,
  loadSelectedScheduleId,
  loadHoursPanelOpen,
  loadMobileAgendaOpen,
  saveMobileAgendaOpen,
  saveSelectedScheduleId,
  saveSelectedAgendaId,
  saveHoursPanelOpen,
  scheduleRepository,
} from './data/scheduleRepository'
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts'
import { useMediaQuery } from './hooks/useMediaQuery'
import { usePresence } from './hooks/usePresence'
import { useScheduleStore } from './hooks/useScheduleStore'
import { validateActivity } from './lib/conflict'
import { cn, createId } from './lib/misc'
import * as ops from './lib/operations'
import { nextActivityTypeColor } from './lib/palette'
import { DAYS, STEP, formatRange } from './lib/time'
import { findSchedule, updateScheduleData } from './lib/schedules'
import * as sch from './lib/schedules'
import { createEmptyData } from './data/defaults'
import type { Activity, ActivityType, AppData, DayIndex, Agenda, ScheduleSettings, TimeRange } from './types'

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
/** Modal de configurações aberto (na aba indicada) ou fechado. */
type Dialog = 'settings' | null
type Toast = { id: number; message: string; tone: 'info' | 'error' }

const EMPTY_DATA: AppData = createEmptyData()

/**
 * Painel "Horas na semana", à direita da grade (só em telas grandes; nas menores é um drawer). Card igual ao da
 * grade: branco e neutro, sem borda, canto superior esquerdo arredondado, sombra bem sutil e colado nas bordas
 * direita e de baixo da tela.
 */
const sidePanelClass =
  'theme-neutral flex w-80 shrink-0 flex-col overflow-y-auto rounded-tl-xl bg-(--theme-bg) shadow-[0_1px_3px_0_rgb(15_23_42/0.06),0_1px_2px_-1px_rgb(15_23_42/0.04)] print:hidden'

/** macOS/iOS: os atalhos usam ⌘ em vez de Ctrl (só para exibir no menu). */
const IS_MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)

export default function App() {
  /** Confirmações com o diálogo do app (no lugar do `confirm()` nativo). */
  const confirm = useConfirm()
  const {
    data: root,
    loaded,
    apply: applyRoot,
    undo,
    redo,
    clearHistory,
    canUndo,
  } = useScheduleStore(scheduleRepository)
  const [preferredAgendaId, setPreferredAgendaId] = useState<string | null>(loadSelectedAgendaId)
  /** Atividades selecionadas (Ctrl/⌘+clique adiciona ou remove da seleção). */
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(() => new Set())
  /** Dias em foco: cabeçalhos clicados (Ctrl/⌘ acumula). Destino do Ctrl+V sem o mouse na grade. */
  const [focusedDays, setFocusedDays] = useState<ReadonlySet<DayIndex>>(() => new Set())
  /**
   * Área vazia selecionada na grade (clique ou arraste), ainda sem popover: um novo clique dentro dela
   * (ou um clique duplo) abre o popover de criação.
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
  const [dialog, setDialog] = useState<Dialog>(null)
  /** Tela de criar cronograma aberta. */
  const [scheduleDialog, setScheduleDialog] = useState(false)
  const [toast, setToast] = useState<Toast | null>(null)
  /** Agenda recém-criada cujo nome está sendo digitado. */
  const [renamingId, setRenamingId] = useState<string | null>(null)
  /**
   * Opção do menu da agenda que leva o foco para outro lugar ("Renomear": o campo do nome; "Excluir":
   * o diálogo de confirmação): ao fechar, o menu não devolve o foco ao gatilho.
   */
  const keepFocusFromMenuRef = useRef(false)
  /** Tipo criado a partir do popover, para ser escolhido nele automaticamente. */
  const [typeToSelect, setTypeToSelect] = useState<string | undefined>()
  /** Atividade copiada com Ctrl+C (área de transferência interna do app). */
  const [clipboard, setClipboard] = useState<Activity[]>([])
  /** Menu de contexto de uma atividade (botão direito), no ponto do clique. Fica guardado ao fechar (animação). */
  const [activityMenu, setActivityMenu] = useState<{
    activityId: string
    x: number
    y: number
    open: boolean
  } | null>(null)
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
  const [hoursOpen, setHoursOpen] = useState(loadHoursPanelOpen)
  const reduceMotion = useReducedMotion()
  useEffect(() => saveHoursPanelOpen(hoursOpen), [hoursOpen])
  /**
   * Telas menores (sem espaço para o painel ao lado da grade): as horas abrem num drawer que sobe de baixo.
   * Ele começa sempre fechado (não usa a preferência salva do painel).
   */
  const compactHours = useMediaQuery('(max-width: 1023px)')
  const [hoursDrawerOpen, setHoursDrawerOpen] = useState(false)
  const hoursShown = compactHours ? hoursDrawerOpen : hoursOpen

  /**
   * Celular: no lugar da barra lateral, uma página inicial com a lista de agendas (`home`); tocar numa delas
   * abre a página da agenda (`agenda`). Abrir uma agenda entra no histórico do navegador, para o botão
   * "voltar" do aparelho trazer de volta à lista. A página aberta fica salva: ao voltar ao app, abre de novo a
   * agenda que estava aberta (a agenda escolhida já é salva à parte).
   */
  const mobile = useMediaQuery(SMALL_SCREEN)
  const [mobileView, setMobileView] = useState<'home' | 'agenda'>(() => (loadMobileAgendaOpen() ? 'agenda' : 'home'))
  useEffect(() => saveMobileAgendaOpen(mobileView === 'agenda'), [mobileView])
  useEffect(() => {
    // Abriu direto na agenda: põe a lista antes dela no histórico, para o "voltar" levar a ela.
    // (Ao recarregar, o navegador já guarda essa entrada; a verificação evita duplicar.)
    if (mobileView === 'agenda' && window.history.state?.cronogramaView !== 'agenda')
      window.history.pushState({ cronogramaView: 'agenda' }, '')
    const onPop = () => setMobileView('home')
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
    // Só ao montar (vale a página com que o app abriu).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const openMobileAgenda = () => {
    if (mobileView === 'agenda') return
    setMobileView('agenda')
    window.history.pushState({ cronogramaView: 'agenda' }, '')
  }
  const backToMobileHome = () => {
    if (window.history.state?.cronogramaView === 'agenda') window.history.back()
    else setMobileView('home')
  }

  /** Cronograma aberto (preferência salva; cai no primeiro se não existir). */
  const [preferredScheduleId, setPreferredScheduleId] = useState<string | null>(loadSelectedScheduleId)
  const schedule = (loaded && findSchedule(root, preferredScheduleId)) || null
  const scheduleId = schedule?.id ?? null
  /** Dados do cronograma aberto: agendas, tipos de atividade, atividades e configuração. */
  const data = schedule?.data ?? EMPTY_DATA
  /** Aplica uma alteração aos dados do cronograma aberto (um passo de desfazer). */
  // (via ref, para `apply` ser estável e não recriar todos os callbacks que dependem dele)
  const scheduleIdRef = useRef(scheduleId)
  // Tema do cronograma aberto (família de cor do Tailwind) no <html>: vale também para modais e menus,
  // que são renderizados fora da árvore do App.
  // Enquanto as configurações estão abertas, a cor escolhida (ainda não salva) já aparece como prévia:
  // `undefined` = sem prévia; `null` = prévia de "Padrão".
  const [previewColor, setPreviewColor] = useState<string | null | undefined>(undefined)
  // Modal fechado por qualquer caminho (salvar, trocar/excluir cronograma…): a prévia acaba.
  if (!dialog && previewColor !== undefined) setPreviewColor(undefined)
  const scheduleColor = previewColor === undefined ? schedule?.color : (previewColor ?? undefined)
  useEffect(() => {
    const root = document.documentElement
    if (scheduleColor) root.dataset.theme = scheduleColor
    else delete root.dataset.theme
  }, [scheduleColor])
  useEffect(() => {
    scheduleIdRef.current = scheduleId
    if (scheduleId) saveSelectedScheduleId(scheduleId)
  }, [scheduleId])
  const apply = useCallback(
    (recipe: (d: AppData) => AppData) => {
      const id = scheduleIdRef.current
      if (id) applyRoot((r) => updateScheduleData(r, id, recipe))
    },
    [applyRoot],
  )

  // Se a agenda preferida não existe mais (excluída, desfeita, importada), cai na primeira.
  const agenda = data.agendas.find((t) => t.id === preferredAgendaId) ?? data.agendas[0] ?? null
  const agendaId = agenda?.id ?? null

  useEffect(() => {
    if (loaded) saveSelectedAgendaId(agendaId)
  }, [loaded, agendaId])

  const agendaActivities = useMemo(
    () => data.activities.filter((s) => s.agendaId === agendaId),
    [data.activities, agendaId],
  )
  const typeMap = useMemo(() => new Map(data.activityTypes.map((t) => [t.id, t])), [data.activityTypes])
  const activityCounts = useMemo(() => {
    const m = new Map<string, number>()
    for (const s of data.activities) m.set(s.agendaId, (m.get(s.agendaId) ?? 0) + 1)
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
   * Clique ou arraste numa área vazia: primeiro só seleciona a área. Um clique dentro da área já selecionada
   * (ou um clique duplo) abre o popover de criação com ela.
   */
  const handleCreate = useCallback(
    (range: TimeRange, clicked: boolean) => {
      // Celular: um toque (ou arraste) numa área vazia já abre o formulário (drawer) de nova atividade.
      if (mobile) {
        selectOnly([])
        setEditor({ mode: 'create', key: createId(), range })
        return
      }
      const inside =
        clicked &&
        cellSelection !== null &&
        range.day === cellSelection.day &&
        range.startMinutes >= cellSelection.startMinutes &&
        range.endMinutes <= cellSelection.endMinutes
      selectOnly([])
      if (inside) {
        setEditor({ mode: 'create', key: createId(), range: cellSelection })
        return
      }
      setEditor(null)
      setCellSelection(range)
    },
    [selectOnly, cellSelection, mobile],
  )

  const handleCommit = useCallback(
    (activityId: string, range: TimeRange) => {
      apply((d) => ops.updateActivity(d, activityId, range))
      selectOnly([activityId])
    },
    [apply, selectOnly],
  )

  /** Ctrl/Alt + arrastar: cola uma cópia da atividade onde foi solta (a original fica no lugar). */
  const handleCopyDrop = useCallback(
    (activity: Activity, range: TimeRange) => {
      const id = createId()
      apply((d) => ops.upsertActivity(d, { ...activity, ...range, id }))
      selectOnly([id])
    },
    [apply, selectOnly],
  )

  const handleActivityClick = useCallback(
    (activity: Activity, additive: boolean) => {
      if (additive) {
        setCellSelection(null)
        // (o foco dos dias é mantido durante a seleção com Ctrl/⌘)
        // Ctrl/⌘+clique: adiciona ou remove da seleção, sem abrir o popover.
        setSelectedIds((prev) => {
          const next = new Set(prev)
          if (next.has(activity.id)) next.delete(activity.id)
          else next.add(activity.id)
          return next
        })
        setEditor(null)
        return
      }
      // Atividade já em foco (única selecionada) ou celular: o clique abre o popover (drawer) de edição.
      if (mobile) selectOnly([activity.id])
      if (mobile || (selectedIds.size === 1 && selectedIds.has(activity.id))) {
        setEditor({ mode: 'edit', activityId: activity.id })
        return
      }
      // Clique simples só seleciona (o popover abre com outro clique, clique duplo ou Enter).
      // Com o popover de outra atividade aberto, ele fecha.
      selectOnly([activity.id])
      setEditor((e) => (e?.mode === 'edit' && e.activityId === activity.id ? e : null))
    },
    [selectOnly, selectedIds, mobile],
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
   * Ctrl/⌘+clique acumula dias (ou tira o dia, se já estava em foco). Clicar de novo no único dia
   * em foco desfaz o foco e a seleção. Sem o mouse na grade, o Ctrl+V cola nos dias em foco.
   */
  const handleDayHeaderClick = useCallback(
    (day: DayIndex, additive: boolean) => {
      setEditor(null)
      setCellSelection(null)
      const ids = agendaActivities.filter((a) => a.day === day).map((a) => a.id)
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
    [agendaActivities, focusedDays, selectedIds],
  )

  /** Seleção por área (Ctrl/⌘ + arrastar na grade). */
  const handleMarqueeSelect = useCallback((ids: ReadonlySet<string>) => {
    setSelectedIds(ids)
    setCellSelection(null)
    setEditor(null)
  }, [])

  // Arrastar na grade fecha o popover, menos o de criação quando o arrastado é o próprio bloco provisório.
  const handleGridDragStart = useCallback(
    (draft: boolean) => setEditor((e) => (e?.mode === 'create' && draft ? e : null)),
    [],
  )

  /**
   * Bloco provisório arrastado/esticado (como uma atividade). Com o formulário aberto, ele acompanha: ao mudar de
   * dia, o dia de origem é trocado pelo novo (os outros dias escolhidos continuam).
   */
  const handleDraftChange = useCallback(
    (range: TimeRange) => {
      if (editor?.mode === 'create') {
        const current = editor.days ?? [editor.range.day]
        const days =
          range.day === editor.range.day
            ? current
            : [...new Set([...current.filter((d) => d !== editor.range.day), range.day])].sort((a, b) => a - b)
        setEditor({ ...editor, range, days, picked: { ...range, days } })
      } else if (cellSelection) {
        setCellSelection(range)
      }
    },
    [editor, cellSelection],
  )

  /** Clique na área selecionada (sem arrastar): abre o popover de criação com ela. */
  const handleDraftClick = useCallback(() => {
    if (!editor && cellSelection) openCreate(cellSelection)
  }, [editor, cellSelection, openCreate])

  const handleReject = useCallback((message: string) => notify(message, 'error'), [notify])

  /** Exclui uma ou várias atividades (um único passo de desfazer). */
  const deleteActivities = useCallback(
    (ids: string[]) => {
      if (ids.length === 0) return
      const remove = new Set(ids)
      apply((d) => ({
        ...d,
        activities: d.activities.filter((a) => !remove.has(a.id)),
      }))
      selectOnly([])
      setEditor(null)
      notify(
        ids.length === 1
          ? 'Atividade excluída.'
          : `${ids.length} atividades excluídas.`,
      )
    },
    [apply, notify, selectOnly],
  )
  const deleteActivity = useCallback((id: string) => deleteActivities([id]), [deleteActivities])

  const editingActivity = editor?.mode === 'edit' ? data.activities.find((s) => s.id === editor.activityId) : undefined
  const editorInitial: ActivityFormValues | null =
    editor?.mode === 'create'
      ? {
          ...editor.range,
          typeId: data.activityTypes[0]?.id ?? '',
          description: '',
        }
      : editingActivity
        ? {
            day: editingActivity.day,
            startMinutes: editingActivity.startMinutes,
            endMinutes: editingActivity.endMinutes,
            typeId: editingActivity.typeId,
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

  const saveActivity = (values: ActivityFormValues) => {
    if (!agendaId) return
    // Criação em vários dias: uma atividade igual em cada dia escolhido (um único passo de desfazer).
    if (!editingActivity && values.days && values.days.length > 1) {
      const created: Activity[] = values.days.map((day) => ({
        id: createId(),
        agendaId,
        typeId: values.typeId,
        day,
        startMinutes: values.startMinutes,
        endMinutes: values.endMinutes,
        ...(values.description ? { description: values.description } : {}),
      }))
      apply((d) => ({ ...d, activities: [...d.activities, ...created] }))
      selectOnly(created.map((a) => a.id))
      setEditor(null)
      notify(`${created.length} atividades criadas.`)
      return
    }
    // Edição com vários dias: a atividade vai para o dia principal e cada dia extra recebe uma cópia (um passo de desfazer).
    if (editingActivity && values.days && values.days.length > 1) {
      const updated: Activity = {
        id: editingActivity.id,
        agendaId: editingActivity.agendaId,
        typeId: values.typeId,
        day: values.day,
        startMinutes: values.startMinutes,
        endMinutes: values.endMinutes,
        ...(values.description ? { description: values.description } : {}),
      }
      const copies: Activity[] = values.days
        .filter((day) => day !== values.day)
        .map((day) => ({ ...updated, id: createId(), day }))
      apply((d) => {
        const next = ops.upsertActivity(d, updated)
        return { ...next, activities: [...next.activities, ...copies] }
      })
      selectOnly([updated.id, ...copies.map((a) => a.id)])
      setEditor(null)
      notify(copies.length === 1 ? 'Atividade salva e copiada para mais 1 dia.' : `Atividade salva e copiada para mais ${copies.length} dias.`)
      return
    }
    const activity: Activity = {
      id: editingActivity?.id ?? createId(),
      agendaId,
      typeId: values.typeId,
      day: values.day,
      startMinutes: values.startMinutes,
      endMinutes: values.endMinutes,
      ...(values.description ? { description: values.description } : {}),
    }
    apply((d) => ops.upsertActivity(d, activity))
    selectOnly([activity.id])
    setEditor(null)
  }

  /** Categorias editadas dentro do popover da atividade (tela "Categorias"): um passo de desfazer. */
  const saveActivityTypes = (types: ActivityType[]) => {
    // (atividades de categorias excluídas saem junto; o popover avisou antes de excluir uma categoria em uso)
    apply((d) => ops.replaceActivityTypes(d, types))
    notify('Categorias salvas.')
  }

  /** Cria um tipo de atividade direto pela busca do popover e já o escolhe na atividade. */
  const createActivityType = (name: string) => {
    const type = {
      id: createId(),
      name,
      color: nextActivityTypeColor(data.activityTypes),
    }
    apply((d) => ops.addActivityType(d, type))
    setTypeToSelect(type.id)
    notify(`Categoria “${name}” criada.`)
  }

  /* ---------- Agendas ---------- */

  const selectAgenda = (id: string) => {
    setPreferredAgendaId(id)
    selectOnly([])
  }

  const saveAgenda = (t: Agenda) => {
    apply((d) => ops.upsertAgenda(d, t))
  }

  /** Primeiro nome livre: `base`, depois `numbered(2)`, `numbered(3)`… */
  const uniqueName = (base: string, numbered = (n: number) => `${base} ${n}`) => {
    const names = new Set(data.agendas.map((t) => t.name))
    let name = base
    for (let n = 2; names.has(name); n++) name = numbered(n)
    return name
  }

  /** Cria uma agenda vazia, abre a página dela e deixa o nome pronto para ser digitado. */
  const createAgenda = () => {
    const t: Agenda = { id: createId(), name: uniqueName('Nova agenda') }
    apply((d) => ops.upsertAgenda(d, t))
    // (o nome não entra em edição: dá para renomear clicando nele ou por "Renomear" no menu)
    selectAgenda(t.id)
    if (mobile) openMobileAgenda()
  }

  /** Nova ordem das agendas (arrastando as bolinhas na barra lateral); um passo de desfazer. */
  const reorderAgendas = (ids: string[]) => {
    // O aberto continua aberto (sem preferência salva, valeria o primeiro da lista, que mudou).
    if (agendaId) setPreferredAgendaId(agendaId)
    apply((d) => {
      const byId = new Map(d.agendas.map((s) => [s.id, s]))
      const ordered = ids.flatMap((id) => byId.get(id) ?? [])
      // (agendas que não vieram na lista, por segurança, ficam no fim)
      return { ...d, agendas: [...ordered, ...d.agendas.filter((s) => !ids.includes(s.id))] }
    })
  }

  /** Cria uma cópia da agenda (com todas as atividades) chamada "Nome (cópia)" e abre a cópia. */
  const duplicateAgenda = (source: Agenda) => {
    const copy: Agenda = {
      id: createId(),
      name: uniqueName(`${source.name} (cópia)`, (n) => `${source.name} (cópia ${n})`),
    }
    apply((d) => ops.duplicateAgenda(ops.upsertAgenda(d, copy), source.id, copy.id))
    selectAgenda(copy.id)
    notify(`Agenda duplicada como “${copy.name}”.`)
  }

  const removeAgenda = async (t: Agenda) => {
    const count = activityCounts.get(t.id) ?? 0
    const ok = await confirm({
      title: 'Excluir agenda?',
      message: `A agenda “${t.name}”${count ? ` e suas ${count} atividade(s) serão excluídas` : ' será excluída'}.`,
      confirmLabel: 'Excluir',
      danger: true,
    })
    if (!ok) return
    apply((d) => ops.removeAgenda(d, t.id))
    notify('Agenda excluída.')
    // Celular: excluída a agenda aberta, volta para a lista.
    if (mobile && mobileView === 'agenda' && t.id === agendaId) backToMobileHome()
  }

  /* ---------- Cronogramas ---------- */

  /**
   * Abre outro cronograma. Limpa seleção, popover, área de transferência e o histórico de desfazer
   * (o Ctrl+Z não deve mexer num cronograma que não está à vista).
   */
  const switchSchedule = (id: string | null) => {
    setPreferredScheduleId(id)
    setPreferredAgendaId(null)
    selectOnly([])
    setEditor(null)
    setClipboard([])
    setDialog(null)
    clearHistory()
  }

  /** Cria o cronograma (com a grade escolhida e uma agenda vazia) e o abre. */
  const createSchedule = ({
    name,
    color,
    settings,
  }: {
    name: string
    color: string | undefined
    settings: ScheduleSettings
  }) => {
    const first: Agenda = { id: createId(), name: 'Minha agenda' }
    const created = {
      id: createId(),
      name: sch.uniqueScheduleName(root, name),
      ...(color ? { color } : {}),
      // Começa sem categorias (são criadas no campo Categoria da atividade).
      data: {
        ...createEmptyData(),
        settings,
        agendas: [first],
      },
    }
    switchSchedule(created.id)
    setPreferredAgendaId(first.id)
    // Depois de limpar o histórico: o Ctrl+Z desfaz a criação.
    applyRoot((r) => sch.addSchedule(r, created))
    setScheduleDialog(false)
    notify(`Cronograma “${created.name}” criado.`)
  }

  const deleteSchedule = async () => {
    if (!schedule) return
    const count = schedule.data.agendas.length
    const ok = await confirm({
      title: 'Excluir cronograma?',
      message: `O cronograma “${schedule.name}”${count ? ` e suas ${count} agenda(s) serão excluídos` : ' será excluído'}.`,
      confirmLabel: 'Excluir',
      danger: true,
    })
    if (!ok) return
    // Abre outro cronograma (ou nenhum, se era o último: aparece a tela de criar) antes de excluir,
    // para o Ctrl+Z desfazer a exclusão.
    const next = root.schedules.find((w) => w.id !== schedule.id)
    switchSchedule(next?.id ?? null)
    applyRoot((r) => sch.removeSchedule(r, schedule.id))
    notify('Cronograma excluído.')
  }

  /** Opções de uma agenda: menu da bolinha dela (sidebar) e do ⋯ na lista do celular. */
  const agendaActions = (target: Agenda): MenuEntry[] => {
    const current = target.id === agendaId
    return [
      {
        label: 'Renomear',
        icon: <Pencil size={15} />,
        onSelect: () => {
          // O foco fica no campo do nome (o menu não o devolve à bolinha ao fechar).
          keepFocusFromMenuRef.current = true
          if (!current) selectAgenda(target.id)
          setRenamingId(target.id)
          // Celular, na lista: abre a página da agenda, onde fica o campo do nome.
          if (mobile) openMobileAgenda()
        },
      },
      {
        label: 'Duplicar',
        icon: <Copy size={15} />,
        onSelect: () => duplicateAgenda(target),
      },
      {
        label: 'Imprimir',
        icon: <Printer size={15} />,
        onSelect: () => {
          // Outra agenda: abre-a primeiro e imprime depois que a página dela for desenhada.
          if (!current) selectAgenda(target.id)
          // (no celular, na lista, a grade só existe na página da agenda)
          if (mobile) openMobileAgenda()
          requestAnimationFrame(() => requestAnimationFrame(() => window.print()))
        },
      },
      'separator',
      {
        label: 'Excluir',
        icon: <Trash2 size={15} />,
        onSelect: () => {
          keepFocusFromMenuRef.current = true // o foco vai para o diálogo de confirmação
          void removeAgenda(target)
        },
        danger: true,
      },
    ]
  }

  /** Ao fechar o menu da agenda: devolve o foco ao gatilho, menos ao renomear ou excluir (ver o ref acima). */
  const agendaMenuFinalFocus = () => {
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
        activityTypes={data.activityTypes}
        settings={data.settings}
        validate={(range) =>
          agendaId
            ? validateActivity(agendaActivities, { ...range, agendaId }, editingActivity?.id, data.settings)
            : null
        }
        onSave={saveActivity}
        onDelete={editingActivity ? () => deleteActivity(editingActivity.id) : undefined}
        onClose={() => setEditor(null)}
        getAnchor={() =>
          document.querySelector(
            editor.mode === 'edit' ? `[data-activity-id="${editor.activityId}"]` : '[data-activity-draft]',
          )
        }
        onSaveTypes={saveActivityTypes}
        activities={data.activities}
        onCreateType={createActivityType}
        selectTypeId={typeToSelect}
        pickedRange={editor.mode === 'create' ? editor.picked : undefined}
        onRangeChange={(range, days) =>
          setEditor((e) => (e && e.mode === editor.mode ? { ...e, range, days } : e))
        }
      />
    )

  /** À direita do nome da agenda: liga/desliga o painel "Horas na semana" (ativo enquanto ele está aberto). */
  const toolbar = (
    <TooltipButton
      content={hoursShown ? 'Ocultar horas na semana' : 'Horas na semana'}
      side="left"
      aria-label="Horas na semana"
      aria-pressed={hoursShown}
      onClick={() => (compactHours ? setHoursDrawerOpen((open) => !open) : setHoursOpen((open) => !open))}
      // Mesmo estilo do botão de configurações da barra lateral; aberto, fica com o fundo branco e o ícone no tema.
      className={cn(
        'grid size-9 shrink-0 cursor-pointer place-items-center rounded-full outline-none hover:bg-white hover:text-(--theme-icon) focus-visible:ring-2 focus-visible:ring-(--theme-icon) print:hidden',
        hoursShown ? 'bg-white text-(--theme-icon)' : 'text-(--theme-text-500)',
      )}
    >
      <Clock size={18} />
    </TooltipButton>
  )

  /* ---------- Seleção, copiar e colar ---------- */

  /** Atividades em foco: a aberta no popover, ou as selecionadas (na agenda atual). */
  const targetIds = (): string[] => {
    const ids = editor?.mode === 'edit' ? [editor.activityId] : [...selectedIds]
    return ids.filter((id) => agendaActivities.some((a) => a.id === id))
  }

  const copyActivities = (targets: string[] = targetIds()) => {
    const ids = new Set(targets)
    const copied = agendaActivities.filter((a) => ids.has(a.id))
    if (copied.length === 0) return
    setClipboard(copied)
    notify(
      copied.length === 1
        ? 'Atividade copiada. Ctrl+V cola onde estiver o mouse.'
        : `${copied.length} atividades copiadas. Ctrl+V cola onde estiver o mouse.`,
    )
  }

  /** Recortar: copia e exclui (um único passo de desfazer); o Ctrl+V cola depois onde estiver o mouse. */
  const cutActivities = (targets: string[] = targetIds()) => {
    const ids = new Set(targets)
    const cut = agendaActivities.filter((a) => ids.has(a.id))
    if (cut.length === 0) return
    setClipboard(cut)
    apply((d) => ({
      ...d,
      activities: d.activities.filter((a) => !ids.has(a.id)),
    }))
    selectOnly([])
    setEditor(null)
    notify(
      cut.length === 1
        ? 'Atividade recortada. Ctrl+V cola onde estiver o mouse.'
        : `${cut.length} atividades recortadas. Ctrl+V cola onde estiver o mouse.`,
    )
  }

  /**
   * Cola as atividades copiadas mantendo as posições relativas entre elas: o canto superior esquerdo
   * do grupo vai para a célula sob o mouse; fora da grade, logo depois do grupo original.
   */
  const pasteActivities = (at?: { day: DayIndex; startMinutes: number }) => {
    if (!agenda) return
    if (clipboard.length === 0) {
      notify('Nada para colar. Selecione uma atividade e use Ctrl+C.', 'error')
      return
    }
    const items = clipboard.filter((a) => data.activityTypes.some((c) => c.id === a.typeId))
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
        ? (singleDay ? focused : focused.slice(0, 1)).map((day) => ({
            day,
            startMinutes: minStart,
          }))
        : [null]
    const placements: ops.Placement[] = []
    let source: Activity[] = []
    for (const target of targets) {
      // Valida contra as atividades existentes e as já colocadas nos outros dias em foco.
      const existing = [
        ...data.activities,
        ...placements.map((p, i) => ({
          ...source[i],
          ...p,
          agendaId: agenda.id,
        })),
      ]
      const placed = ops.placeGroup(existing, agenda.id, items, target, data.settings)
      if (!placed) {
        notify(
          !target
            ? 'Não há horário livre logo depois das originais.'
            : targets.length > 1
              ? `Não cabe em ${DAYS[target.day]}: conflito com outra atividade.`
              : 'Não cabe aqui: conflito com outra atividade ou dia indisponível.',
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
      agendaId: agenda.id,
    }))
    apply((d) => ({ ...d, activities: [...d.activities, ...copies] }))
    setEditor(null)
    selectOnly(copies.map((c) => c.id))
    const first = copies[0]
    notify(
      copies.length === 1
        ? `Atividade colada em ${DAYS[first.day]}, ${formatRange(first.startMinutes, first.endMinutes)}.`
        : `${copies.length} atividades coladas.`,
    )
  }

  // Os atalhos ficam ativos com o popover de atividade aberto (ele não é modal);
  // só os modais (tipos de atividade, configurações) os desligam.
  // Em campos de texto/seleção as teclas mantêm o comportamento normal (ver useKeyboardShortcuts).
  useKeyboardShortcuts({
    enabled: dialog === null && !scheduleDialog,
    onUndo: undo,
    onRedo: redo,
    onDelete: () => {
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
    onCopy: () => copyActivities(),
    onCut: () => cutActivities(),
    onPaste: () => pasteActivities(),
  })

  /* ---------- Menu de contexto da atividade ---------- */

  const menuActivity = activityMenu && agendaActivities.find((a) => a.id === activityMenu.activityId)
  // Ações sobre a seleção inteira quando a atividade clicada faz parte dela; senão, só sobre ela.
  const menuTargets = menuActivity
    ? selectedIds.has(menuActivity.id) && selectedIds.size > 1
      ? agendaActivities.filter((a) => selectedIds.has(a.id)).map((a) => a.id)
      : [menuActivity.id]
    : []
  const shortcut = (key: string) => (
    <kbd className="font-sans text-xs text-(--theme-text-400)">{IS_MAC ? `⌘${key}` : `Ctrl+${key}`}</kbd>
  )
  const activityMenuItems: MenuEntry[] = menuActivity
    ? [
        ...(menuTargets.length === 1
          ? [
              {
                label: 'Editar',
                icon: <Pencil size={15} />,
                onSelect: () => handleActivityEdit(menuActivity),
              },
              'separator' as const,
            ]
          : []),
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
          onSelect: () =>
            pasteActivities({
              day: menuActivity.day,
              startMinutes: menuActivity.endMinutes,
            }),
        },
        'separator',
        {
          label: menuTargets.length === 1 ? 'Excluir' : `Excluir ${menuTargets.length} atividades`,
          icon: <Trash2 size={15} />,
          danger: true,
          onSelect: () => deleteActivities(menuTargets),
        },
      ]
    : []

  // Modais que continuam montados enquanto animam a saída.
  const settingsPresence = usePresence(dialog)
  const newSchedulePresence = usePresence<'required' | 'optional'>(
    loaded && !schedule ? 'required' : scheduleDialog ? 'optional' : null,
  )

  const scheduleSwitcher = schedule && (
    <ScheduleSwitcher
      schedules={root.schedules}
      currentId={schedule.id}
      onSwitch={switchSchedule}
      onCreate={() => setScheduleDialog(true)}
    />
  )

  if (!loaded) {
    return <div className="grid min-h-dvh place-items-center text-(--theme-text-500)">Carregando…</div>
  }

  return (
    <div className="flex h-dvh flex-col bg-(--theme-bg) transition-colors print:h-auto print:transition-none">
      <div className="flex min-h-0 flex-1">
        {mobile && mobileView === 'home' ? (
          <MobileHome
            scheduleSwitcher={scheduleSwitcher}
            scheduleName={schedule?.name ?? ''}
            agendas={data.agendas}
            activities={data.activities}
            selectedId={agendaId}
            onOpen={(id) => {
              selectAgenda(id)
              openMobileAgenda()
            }}
            onCreate={createAgenda}
            agendaActions={agendaActions}
            onOpenSettings={() => setDialog('settings')}
            onReorder={reorderAgendas}
          />
        ) : (
          <>
            {/* No celular a barra lateral dá lugar à página inicial (MobileHome). */}
            {!mobile && (
              <AgendaSidebar
                agendas={data.agendas}
                selectedId={agendaId}
                onSelect={selectAgenda}
                onCreate={createAgenda}
                agendaActions={agendaActions}
                menuFinalFocus={agendaMenuFinalFocus}
                onReorder={reorderAgendas}
                onOpenSettings={() => setDialog('settings')}
                scheduleSwitcher={scheduleSwitcher}
              />
            )}
            <div className="flex min-h-0 min-w-0 flex-1 flex-col lg:flex-row">
              {/* Grade */}
              <main className="flex min-h-0 min-w-0 flex-1 flex-col">
                {agenda ? (
                  <>
                    {/* Header: nome da agenda no meio e, à direita, as horas na semana. */}
                    <div className="grid min-h-15 grid-cols-[1fr_auto_1fr] items-center gap-2 p-3 print:px-0">
                      {mobile ? (
                        // Celular: volta para a lista de agendas.
                        <TooltipButton
                          onClick={backToMobileHome}
                          content="Voltar para as agendas"
                          side="bottom"
                          className="btn-icon -ml-1 justify-self-start print:hidden"
                          aria-label="Voltar para as agendas"
                        >
                          <ChevronLeft size={20} />
                        </TooltipButton>
                      ) : (
                        <div aria-hidden />
                      )}
                      <div className="flex min-w-0 items-center justify-center gap-0.5">
                        <EditableTitle
                          // A chave muda ao pedir para renomear: o título remonta já em modo de edição.
                          key={`${agenda.id}:${renamingId === agenda.id}`}
                          value={agenda.name}
                          startEditing={renamingId === agenda.id}
                          onEditEnd={() => setRenamingId(null)}
                          label="Nome da agenda"
                          onSave={(name) => saveAgenda({ ...agenda, name })}
                        />
                      </div>
                      <div className="flex justify-end">{toolbar}</div>
                    </div>
                    <div className="flex min-h-0 flex-1 flex-col gap-3 lg:flex-row">
                      <AgendaGrid
                        key={agenda.id}
                        agendaId={agenda.id}
                        activities={agendaActivities}
                        activityTypes={typeMap}
                        settings={data.settings}
                        selectedIds={selectedIds}
                        onCreate={handleCreate}
                        onCommit={handleCommit}
                        onCopy={handleCopyDrop}
                        onActivityClick={handleActivityClick}
                        onActivityEdit={handleActivityEdit}
                        onActivityContextMenu={handleActivityContextMenu}
                        onCellContextMenu={handleCellContextMenu}
                        onReject={handleReject}
                        // Arrastar na grade (criar em outra hora, mover, esticar) fecha o popover aberto: ele anima a
                        // saída no lugar, e o novo (se for criação) entra ao soltar.
                        onDragStart={handleGridDragStart}
                        onDraftChange={handleDraftChange}
                        onDraftClick={handleDraftClick}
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
                        focusedDays={focusedDays}
                        sidePanelOpen={hoursOpen && !compactHours}
                        onMarqueeSelect={handleMarqueeSelect}
                      />
                      {/* Painel "Horas na semana" à direita da grade (em telas menores, o drawer abaixo) */}
                      {/*
                          Abre e fecha animando a largura (a grade acompanha) com fade; a margem negativa compensa o
                          gap-3 quando fechado, para não haver salto no fim. Sem animação na primeira carga e com
                          "reduzir movimento". `overflow-clip` com margem: corta o conteúdo durante a animação sem
                          cortar a sombra do card.
                       */}
                      <AnimatePresence initial={false}>
                        {hoursOpen && !compactHours && (
                          <motion.div
                            key="hours-panel"
                            className="flex shrink-0 overflow-clip [overflow-clip-margin:4px] print:hidden"
                            initial={{ width: 0, marginLeft: -12, opacity: 0 }}
                            animate={{ width: 320, marginLeft: 0, opacity: 1 }}
                            exit={{ width: 0, marginLeft: -12, opacity: 0 }}
                            transition={reduceMotion ? { duration: 0 } : { duration: 0.28, ease: [0.32, 0.72, 0, 1] }}
                          >
                            <aside className={sidePanelClass} aria-labelledby="hours-panel-title">
                              {/* Cabeçalho no mesmo padrão do dos dias da grade (altura, texto e linha de baixo). */}
                              <h2
                                id="hours-panel-title"
                                className="sticky top-0 z-10 shrink-0 border-b border-(--theme-border-strong) bg-(--theme-bg) py-2 text-center text-sm font-semibold text-(--theme-text-700)"
                              >
                                Horas na semana
                              </h2>
                              <div className="p-4">
                                <HoursSummary
                                  agendaId={agenda.id}
                                  activities={data.activities}
                                  activityTypes={data.activityTypes}
                                />
                              </div>
                            </aside>
                          </motion.div>
                        )}
                      </AnimatePresence>
                      {compactHours && (
                        <HoursDrawer open={hoursDrawerOpen} onOpenChange={setHoursDrawerOpen}>
                          <HoursSummary
                            agendaId={agenda.id}
                            activities={data.activities}
                            activityTypes={data.activityTypes}
                          />
                        </HoursDrawer>
                      )}
                    </div>
                    {/* Legenda só na impressão */}
                    <div className="mt-3 hidden print:block">
                      <Legend activityTypes={data.activityTypes} />
                    </div>
                  </>
                ) : (
                  <>
                    <div className="grid flex-1 place-items-center border-t border-(--theme-border) p-10 text-center">
                      <div>
                        <p className="font-medium text-(--theme-text-800)">Nenhuma agenda criada</p>
                        <button type="button" onClick={createAgenda} className="btn btn-primary mt-3">
                          <Plus size={16} /> Nova agenda
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </main>
            </div>
          </>
        )}
      </div>

      {/* Menu de contexto da atividade (botão direito), aberto no ponto do clique. */}
      {activityMenu && (
        <ActionMenu
          open={activityMenu.open && !!menuActivity}
          onOpenChange={(open) => !open && setActivityMenu((m) => m && { ...m, open: false })}
          heading={menuTargets.length > 1 ? `${menuTargets.length} atividades` : undefined}
          items={activityMenuItems}
          anchor={{
            getBoundingClientRect: () => new DOMRect(activityMenu.x, activityMenu.y, 0, 0),
          }}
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
          anchor={{
            getBoundingClientRect: () => new DOMRect(cellMenu.x, cellMenu.y, 0, 0),
          }}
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
              activityTypes={data.activityTypes}
              settings={data.settings}
              validate={() => null}
              onSave={() => {}}
              onClose={() => {}}
              getAnchor={() => document.querySelector(closingPopover.selector)}
              onSaveTypes={() => {}}
              activities={[]}
              onCreateType={() => {}}
            />
          )}

      {/* Modais */}
      {settingsPresence.shown && (
        <SettingsDialog
          open={settingsPresence.open}
          onClosed={settingsPresence.onClosed}
          scheduleName={schedule?.name ?? ''}
          scheduleColor={schedule?.color}
          onDeleteSchedule={deleteSchedule}
          settings={data.settings}
          activities={data.activities}
          onPreviewColor={(c) => setPreviewColor(c ?? null)}
          onClose={() => {
            setPreviewColor(undefined)
            setDialog(null)
          }}
          onSave={({ scheduleName, scheduleColor, settings }) => {
            setPreviewColor(undefined)
            const id = schedule?.id
            if (id) {
              // Um único passo de desfazer para nome, cor e grade.
              applyRoot((r) =>
                sch.updateScheduleData(
                  sch.setScheduleColor(sch.renameSchedule(r, id, scheduleName), id, scheduleColor),
                  id,
                  (d) => ops.applySettings(d, settings),
                ),
              )
            }
            setDialog(null)
            notify('Configurações salvas.')
          }}
        />
      )}

      {/* Sem nenhum cronograma (todos excluídos), a tela de criar fica aberta e não pode ser fechada. */}
      {/* Primeiro acesso (ou todos os cronogramas excluídos): obrigatória, sem fechar. Com algo para desfazer (acabou de
          excluir o último), o campo não recebe o foco, para o Ctrl+Z desfazer a exclusão. */}
      {newSchedulePresence.shown && (
        <NewSchedulePage
          key={newSchedulePresence.shown}
          open={newSchedulePresence.open}
          onClosed={newSchedulePresence.onClosed}
          onCreate={createSchedule}
          onCancel={newSchedulePresence.shown === 'optional' ? () => setScheduleDialog(false) : undefined}
          focusName={newSchedulePresence.shown === 'required' ? !canUndo : undefined}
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
                'fixed bottom-4 left-1/2 z-60 -translate-x-1/2 rounded-lg px-4 py-2.5 text-sm font-medium shadow-lg print:hidden',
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
