import { CalendarCog, Check, ChevronLeft, ClipboardPaste, Clock, Copy, Palette, Pencil, Plus, Printer, Scissors, Trash2 } from 'lucide-react'
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'motion/react'
import { TooltipButton } from './components/Tooltip'
import { ActionMenu } from './components/ActionMenu'
import { useConfirm } from './hooks/useConfirm'
import type { MenuEntry } from './components/ActionMenu'
import { EditableTitle } from './components/EditableTitle'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { HoursSummary } from './components/HoursSummary'
import { Legend } from './components/Legend'
import { ScheduleGrid } from './components/ScheduleGrid'
import type { CellLocator } from './components/ScheduleGrid'
import { ActivityPopover } from './components/ActivityPopover'
import type { ActivityFormValues } from './components/ActivityPopover'
import { HoursDrawer } from './components/HoursDrawer'
import { MobileHome } from './components/MobileHome'
import { NewSchedulePage } from './components/NewSchedulePage'
import { SMALL_SCREEN } from './components/drawerStyles'
import { ScheduleGridDialog } from './components/ScheduleGridDialog'
import { ScheduleSidebar } from './components/ScheduleSidebar'
import {
  loadSelectedScheduleId,
  loadHoursPanelOpen,
  loadMobileScheduleOpen,
  saveMobileScheduleOpen,
  saveSelectedScheduleId,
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
import { THEME_COLORS, nextCategoryColor, tailwindShade } from './lib/palette'
import { DAYS, DEFAULT_GRID, STEP, formatRange } from './lib/time'
import type { Activity, Category, DayIndex, GridSettings, Schedule, TimeRange } from './types'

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
  const { data, loaded, apply, undo, redo, canUndo } = useScheduleStore(scheduleRepository)
  const [preferredScheduleId, setPreferredScheduleId] = useState<string | null>(loadSelectedScheduleId)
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
  /** Tela "Novo cronograma" aberta (pelo +). Sem nenhum cronograma, ela fica aberta de qualquer jeito. */
  const [newScheduleOpen, setNewScheduleOpen] = useState(false)
  /** Cronograma cuja grade está sendo configurada (modal "Grade"). */
  const [gridScheduleId, setGridScheduleId] = useState<string | null>(null)
  const [toast, setToast] = useState<Toast | null>(null)
  /** Cronograma recém-criado cujo nome está sendo digitado. */
  const [renamingId, setRenamingId] = useState<string | null>(null)
  /**
   * Opção do menu do cronograma que leva o foco para outro lugar ("Renomear": o campo do nome; "Excluir":
   * o diálogo de confirmação): ao fechar, o menu não devolve o foco ao gatilho.
   */
  const keepFocusFromMenuRef = useRef(false)
  /** Categoria criada a partir do popover, para ser escolhido nele automaticamente. */
  const [categoryToSelect, setCategoryToSelect] = useState<string | undefined>()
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
   * Celular: no lugar da barra lateral, uma página inicial com a lista de cronogramas (`home`); tocar num deles
   * abre a página do cronograma (`schedule`). Abrir um cronograma entra no histórico do navegador, para o botão
   * "voltar" do aparelho trazer de volta à lista. A página aberta fica salva: ao voltar ao app, abre de novo a
   * cronograma que estava aberto (o cronograma escolhido já é salvo à parte).
   */
  const mobile = useMediaQuery(SMALL_SCREEN)
  const [mobileView, setMobileView] = useState<'home' | 'schedule'>(() => (loadMobileScheduleOpen() ? 'schedule' : 'home'))
  useEffect(() => saveMobileScheduleOpen(mobileView === 'schedule'), [mobileView])
  useEffect(() => {
    // Abriu direto no cronograma: põe a lista antes dele no histórico, para o "voltar" levar a ela.
    // (Ao recarregar, o navegador já guarda essa entrada; a verificação evita duplicar.)
    if (mobileView === 'schedule' && window.history.state?.mobileView !== 'schedule')
      window.history.pushState({ mobileView: 'schedule' }, '')
    const onPop = () => setMobileView('home')
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
    // Só ao montar (vale a página com que o app abriu).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const openMobileSchedule = () => {
    if (mobileView === 'schedule') return
    setMobileView('schedule')
    window.history.pushState({ mobileView: 'schedule' }, '')
  }
  const backToMobileHome = () => {
    if (window.history.state?.mobileView === 'schedule') window.history.back()
    else setMobileView('home')
  }


  // Se o cronograma preferido não existe mais (excluído ou desfeito), cai no primeiro.
  const schedule = data.schedules.find((a) => a.id === preferredScheduleId) ?? data.schedules[0] ?? null
  const scheduleId = schedule?.id ?? null
  /** Grade (dias e período) do cronograma aberto. */
  const grid = schedule?.grid ?? DEFAULT_GRID

  useEffect(() => {
    if (loaded) saveSelectedScheduleId(scheduleId)
  }, [loaded, scheduleId])

  /*
   * Tema do cronograma aberto (família de cor do Tailwind) no <html>: vale também para modais e menus, que são renderizados
   * fora da árvore do App. Na lista de cronogramas do celular, nenhum está aberto: tema padrão.
   */
  const themeColor = mobile && mobileView === 'home' ? undefined : schedule?.color
  useEffect(() => {
    const html = document.documentElement
    if (themeColor) html.dataset.theme = themeColor
    else delete html.dataset.theme
  }, [themeColor])

  const scheduleActivities = useMemo(
    () => data.activities.filter((a) => a.scheduleId === scheduleId),
    [data.activities, scheduleId],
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

  const editingActivity = editor?.mode === 'edit' ? data.activities.find((a) => a.id === editor.activityId) : undefined
  const editorInitial: ActivityFormValues | null =
    editor?.mode === 'create'
      ? {
          ...editor.range,
          categoryId: data.categories[0]?.id ?? '',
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

  const saveActivity = (values: ActivityFormValues) => {
    if (!scheduleId) return
    // Criação em vários dias: uma atividade igual em cada dia escolhido (um único passo de desfazer).
    if (!editingActivity && values.days && values.days.length > 1) {
      const created: Activity[] = values.days.map((day) => ({
        id: createId(),
        scheduleId,
        categoryId: values.categoryId,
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
        scheduleId: editingActivity.scheduleId,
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
      scheduleId,
      categoryId: values.categoryId,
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
  const saveCategories = (categories: Category[]) => {
    // (atividades de categorias excluídas saem junto; o popover avisou antes de excluir uma categoria em uso)
    apply((d) => ops.replaceCategories(d, categories))
    notify('Categorias salvas.')
  }

  /** Cria uma categoria direto pela busca do popover e já o escolhe na atividade. */
  const createCategory = (name: string) => {
    const category = {
      id: createId(),
      name,
      color: nextCategoryColor(data.categories),
    }
    apply((d) => ops.addCategory(d, category))
    setCategoryToSelect(category.id)
    notify(`Categoria “${name}” criada.`)
  }

  /* ---------- Cronogramas ---------- */

  const selectSchedule = (id: string) => {
    setPreferredScheduleId(id)
    selectOnly([])
  }

  const saveSchedule = (schedule: Schedule) => {
    apply((d) => ops.upsertSchedule(d, schedule))
  }

  /** Primeiro nome livre: `base`, depois `numbered(2)`, `numbered(3)`… */
  const uniqueName = (base: string, numbered = (n: number) => `${base} ${n}`) => {
    const names = new Set(data.schedules.map((a) => a.name))
    let name = base
    for (let n = 2; names.has(name); n++) name = numbered(n)
    return name
  }

  /** Cria o cronograma escolhido na tela "Novo cronograma" (nome, tema e grade) e abre a página dele. */
  const createSchedule = ({ name, color, grid }: { name: string; color: string | undefined; grid: GridSettings }) => {
    const newSchedule: Schedule = { id: createId(), name: uniqueName(name), grid, ...(color ? { color } : {}) }
    apply((d) => ops.upsertSchedule(d, newSchedule))
    selectSchedule(newSchedule.id)
    if (mobile) openMobileSchedule()
    setNewScheduleOpen(false)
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
      ...(source.color ? { color: source.color } : {}),
    }
    apply((d) => ops.duplicateSchedule(ops.upsertSchedule(d, copy), source.id, copy.id))
    selectSchedule(copy.id)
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
    if (mobile && mobileView === 'schedule' && schedule.id === scheduleId) backToMobileHome()
  }


  /** Opções de um cronograma: menu da bolinha dele (sidebar) e do ⋯ na lista do celular. */
  const scheduleActions = (target: Schedule): MenuEntry[] => {
    const current = target.id === scheduleId
    return [
      {
        label: 'Renomear',
        icon: <Pencil size={15} />,
        onSelect: () => {
          // O foco fica no campo do nome (o menu não o devolve à bolinha ao fechar).
          keepFocusFromMenuRef.current = true
          if (!current) selectSchedule(target.id)
          setRenamingId(target.id)
          // Celular, na lista: abre a página do cronograma, onde fica o campo do nome.
          if (mobile) openMobileSchedule()
        },
      },
      {
        // Submenu com "Padrão" e as famílias de cor do Tailwind (bolinha no tom 700, ✓ na atual). Aplica na hora.
        label: 'Tema',
        icon: <Palette size={15} />,
        submenu: [{ key: undefined, name: 'Padrão' }, ...THEME_COLORS].map((theme) => ({
          label: theme.name,
          icon: (
            <span
              aria-hidden
              className="size-3.5 shrink-0 rounded-full"
              style={{ backgroundColor: theme.key ? tailwindShade(theme.key, 700) : 'var(--color-slate-900)' }}
            />
          ),
          trailing: target.color === theme.key ? <Check size={15} className="text-(--theme-text-900)" /> : undefined,
          onSelect: () => apply((d) => ops.setScheduleColor(d, target.id, theme.key)),
        })),
      },
      {
        label: 'Grade',
        icon: <CalendarCog size={15} />,
        onSelect: () => {
          keepFocusFromMenuRef.current = true // o foco vai para o modal da grade
          setGridScheduleId(target.id)
        },
      },
      {
        label: 'Duplicar',
        icon: <Copy size={15} />,
        onSelect: () => duplicateSchedule(target),
      },
      {
        label: 'Imprimir',
        icon: <Printer size={15} />,
        onSelect: () => {
          // Outro cronograma: abre-o primeiro e imprime depois que a página dele for desenhada.
          if (!current) selectSchedule(target.id)
          // (no celular, na lista, a grade só existe na página do cronograma)
          if (mobile) openMobileSchedule()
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
        validate={(range) =>
          scheduleId
            ? validateActivity(scheduleActivities, { ...range, scheduleId }, editingActivity?.id, grid)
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
        onSaveCategories={saveCategories}
        activities={data.activities}
        onCreateCategory={createCategory}
        selectCategoryId={categoryToSelect}
        pickedRange={editor.mode === 'create' ? editor.picked : undefined}
        onRangeChange={(range, days) =>
          setEditor((e) => (e && e.mode === editor.mode ? { ...e, range, days } : e))
        }
      />
    )

  /** À direita do nome do cronograma: liga/desliga o painel "Horas na semana" (ativo enquanto ele está aberto). */
  const toolbar = (
    <TooltipButton
      content={hoursShown ? 'Ocultar horas na semana' : 'Horas na semana'}
      side="left"
      aria-label="Horas na semana"
      aria-pressed={hoursShown}
      onClick={() => (compactHours ? setHoursDrawerOpen((open) => !open) : setHoursOpen((open) => !open))}
      // Botão redondo; aberto, fica com o fundo branco e o ícone na cor do tema.
      className={cn(
        'grid size-9 shrink-0 cursor-pointer place-items-center rounded-full outline-none hover:bg-white hover:text-(--theme-icon) focus-visible:ring-2 focus-visible:ring-(--theme-icon) print:hidden',
        hoursShown ? 'bg-white text-(--theme-icon)' : 'text-(--theme-text-500)',
      )}
    >
      <Clock size={18} />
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
    notify(
      copied.length === 1
        ? 'Atividade copiada. Ctrl+V cola onde estiver o mouse.'
        : `${copied.length} atividades copiadas. Ctrl+V cola onde estiver o mouse.`,
    )
  }

  /** Recortar: copia e exclui (um único passo de desfazer); o Ctrl+V cola depois onde estiver o mouse. */
  const cutActivities = (targets: string[] = targetIds()) => {
    const ids = new Set(targets)
    const cut = scheduleActivities.filter((a) => ids.has(a.id))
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
    if (!schedule) return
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
          scheduleId: schedule.id,
        })),
      ]
      const placed = ops.placeGroup(existing, schedule.id, items, target, schedule.grid)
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
      scheduleId: schedule.id,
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
  // só os modais (grade, tela de novo cronograma aberta pelo +) os desligam. Com a tela obrigatória (nenhum
  // cronograma), continuam ativos: o Ctrl+Z desfaz a exclusão do último.
  // Em campos de texto/seleção as teclas mantêm o comportamento normal (ver useKeyboardShortcuts).
  useKeyboardShortcuts({
    enabled: gridScheduleId === null && !newScheduleOpen,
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
  // (se o cronograma deixar de existir com o modal aberto, ele fecha)
  const gridSchedule = data.schedules.find((a) => a.id === gridScheduleId) ?? null
  const gridPresence = usePresence(gridSchedule)
  // Sem nenhum cronograma (primeiro acesso, ou todos excluídos): obrigatória, sem fechar.
  const newSchedulePresence = usePresence<'required' | 'optional'>(
    loaded && data.schedules.length === 0 ? 'required' : newScheduleOpen ? 'optional' : null,
  )

  if (!loaded) {
    return <div className="grid min-h-dvh place-items-center text-(--theme-text-500)">Carregando…</div>
  }

  return (
    <div className="flex h-dvh flex-col bg-(--theme-bg) transition-colors print:h-auto print:transition-none">
      <div className="flex min-h-0 flex-1">
        {mobile && mobileView === 'home' ? (
          <MobileHome
            schedules={data.schedules}
            activities={data.activities}
            selectedId={scheduleId}
            onOpen={(id) => {
              selectSchedule(id)
              openMobileSchedule()
            }}
            onCreate={() => setNewScheduleOpen(true)}
            scheduleActions={scheduleActions}
            onReorder={reorderSchedules}
          />
        ) : (
          <>
            {/* No celular a barra lateral dá lugar à página inicial (MobileHome). */}
            {!mobile && (
              <ScheduleSidebar
                schedules={data.schedules}
                selectedId={scheduleId}
                onSelect={selectSchedule}
                onCreate={() => setNewScheduleOpen(true)}
                scheduleActions={scheduleActions}
                menuFinalFocus={scheduleMenuFinalFocus}
                onReorder={reorderSchedules}
              />
            )}
            <div className="flex min-h-0 min-w-0 flex-1 flex-col lg:flex-row">
              {/* Grade */}
              <main className="flex min-h-0 min-w-0 flex-1 flex-col">
                {schedule ? (
                  <>
                    {/* Header: nome do cronograma no meio e, à direita, as horas na semana. */}
                    <div className="grid min-h-15 grid-cols-[1fr_auto_1fr] items-center gap-2 p-3 print:px-0">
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
                        <EditableTitle
                          // A chave muda ao pedir para renomear: o título remonta já em modo de edição.
                          key={`${schedule.id}:${renamingId === schedule.id}`}
                          value={schedule.name}
                          startEditing={renamingId === schedule.id}
                          onEditEnd={() => setRenamingId(null)}
                          label="Nome do cronograma"
                          onSave={(name) => saveSchedule({ ...schedule, name })}
                        />
                      </div>
                      <div className="flex justify-end">{toolbar}</div>
                    </div>
                    <div className="flex min-h-0 flex-1 flex-col gap-3 lg:flex-row">
                      <ScheduleGrid
                        key={schedule.id}
                        scheduleId={schedule.id}
                        activities={scheduleActivities}
                        categories={categoryMap}
                        grid={grid}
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
                                  scheduleId={schedule.id}
                                  activities={data.activities}
                                  categories={data.categories}
                                />
                              </div>
                            </aside>
                          </motion.div>
                        )}
                      </AnimatePresence>
                      {compactHours && (
                        <HoursDrawer open={hoursDrawerOpen} onOpenChange={setHoursDrawerOpen}>
                          <HoursSummary
                            scheduleId={schedule.id}
                            activities={data.activities}
                            categories={data.categories}
                          />
                        </HoursDrawer>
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
                        <button type="button" onClick={() => setNewScheduleOpen(true)} className="btn btn-primary mt-3">
                          <Plus size={16} /> Novo cronograma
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
              categories={data.categories}
              grid={grid}
              validate={() => null}
              onSave={() => {}}
              onClose={() => {}}
              getAnchor={() => document.querySelector(closingPopover.selector)}
              onSaveCategories={() => {}}
              activities={[]}
              onCreateCategory={() => {}}
            />
          )}

      {/* Modais */}
      {gridPresence.shown && (
        <ScheduleGridDialog
          key={gridPresence.shown.id}
          open={gridPresence.open}
          onClosed={gridPresence.onClosed}
          scheduleName={gridPresence.shown.name}
          grid={gridPresence.shown.grid}
          activities={data.activities.filter((a) => a.scheduleId === gridPresence.shown?.id)}
          onClose={() => setGridScheduleId(null)}
          onSave={(next) => {
            const id = gridPresence.shown?.id
            if (id) apply((d) => ops.applyScheduleGrid(d, id, next))
            setGridScheduleId(null)
            notify('Grade salva.')
          }}
        />
      )}

      {/* Com algo para desfazer (acabou de excluir o último), o campo não recebe o foco, para o Ctrl+Z desfazer. */}
      {newSchedulePresence.shown && (
        <NewSchedulePage
          key={newSchedulePresence.shown}
          open={newSchedulePresence.open}
          onClosed={newSchedulePresence.onClosed}
          onCreate={createSchedule}
          onCancel={newSchedulePresence.shown === 'optional' ? () => setNewScheduleOpen(false) : undefined}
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
