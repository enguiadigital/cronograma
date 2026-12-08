import { Clock, ClockCheck, Plus, Tag, Tags, TextAlignStart, Trash2 } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { cn } from '../lib/misc'
import { CATEGORY_COLORS, nextCategoryColor } from '../lib/palette'
import { addBlankCategory, categoriesToSave } from '../lib/settingsDraft'
import { DAYS, DAY_SHORT, STEP, formatDuration, timeSelectOptions } from '../lib/time'
import type { Activity, DayIndex, GridSettings, Category, TimeRange } from '../types'
import { CategoriesEditor } from './CategoriesEditor'
import { ColorPalettePicker } from './ColorPalettePicker'
import { AnchoredPopover } from './AnchoredPopover'
import { Select } from './Select'
import { TooltipButton } from './Tooltip'

export type ActivityFormValues = TimeRange & {
  categoryId: string
  description: string
  /**
   * Todos os dias escolhidos (`day` é um deles). Ao criar: uma atividade igual em cada. Ao editar: a atividade vai
   * para `day` e os demais dias recebem uma cópia.
   */
  days?: DayIndex[]
}

type Props = {
  /** Aberto (false = animando o fechamento; ao terminar, `onClosed`). */
  open?: boolean
  onClosed?: () => void
  mode: 'create' | 'edit'
  initial: ActivityFormValues
  categories: Category[]
  /** Dias e período permitidos. */
  grid: GridSettings
  /** Retorna a mensagem de erro (impede salvar), ou null se o intervalo for válido. */
  validate: (range: TimeRange) => string | null
  /** Quantas atividades conflitam com o intervalo: só um aviso (ao salvar, o app pergunta se aplica mesmo assim). */
  countConflicts?: (range: TimeRange) => number
  onSave: (values: ActivityFormValues) => void
  onDelete?: () => void
  onClose: () => void
  /** Elemento da grade ao qual o popover se ancora (a atividade, ou o bloco provisório ao criar). */
  getAnchor: () => Element | null
  /** Avisa mudanças de dia/horário (para os blocos provisórios acompanharem); `days` = todos os dias. */
  onRangeChange?: (range: TimeRange, days: DayIndex[]) => void
  /** Salva as categorias organizadas na tela "Categorias" do próprio popover. */
  onSaveCategories: (categories: Category[]) => void
  /** Todas as atividades (para avisar ao excluir uma categoria em uso). */
  activities: Activity[]
  /**
   * Cria na hora uma categoria (que depois chega em `selectCategoryId`). Sem cor (criada pela lista suspensa), fica com a
   * próxima cor livre da paleta.
   */
  onCreateCategory: (name: string, color?: string) => void
  /** Categoria recém-criada a ser escolhida automaticamente. */
  selectCategoryId?: string
  /** Bloco provisório arrastado na grade com o popover aberto: passa a ser os dias, início e fim. */
  pickedRange?: TimeRange & { days: DayIndex[] }
}

/**
 * Popover ao lado da atividade para escolher a categoria e a descrição (e ajustar dia/horário).
 * No celular aparece como drawer que sobe de baixo.
 */
export function ActivityPopover({
  mode,
  initial,
  categories,
  grid,
  validate,
  countConflicts,
  onSave,
  onDelete,
  onClose,
  getAnchor,
  onRangeChange,
  onSaveCategories,
  activities,
  onCreateCategory,
  selectCategoryId,
  open = true,
  onClosed,
  pickedRange,
}: Props) {
  const [values, setValues] = useState<ActivityFormValues>(() => ({
    ...initial,
    categoryId: categories.some((c) => c.id === initial.categoryId) ? initial.categoryId : '',
  }))
  // Quando uma categoria é criada a partir da busca, ela passa a ser a escolhida
  // (ajuste de estado durante a renderização, quando a prop muda).
  const [lastSelectTypeId, setLastSelectTypeId] = useState(selectCategoryId)
  if (selectCategoryId !== lastSelectTypeId) {
    setLastSelectTypeId(selectCategoryId)
    if (selectCategoryId) setValues((v) => ({ ...v, categoryId: selectCategoryId }))
  }

  /** Vários dias podem ser escolhidos (ao criar, uma atividade em cada; ao editar, cópias nos dias extras). */
  const [selectedDays, setSelectedDays] = useState<DayIndex[]>(() =>
    initial.days && initial.days.length > 0 ? initial.days : [initial.day],
  )
  // Novo período escolhido na grade: atualiza dia(s), início e fim, mantendo categoria e descrição.
  const [lastPicked, setLastPicked] = useState(pickedRange)
  if (pickedRange !== lastPicked) {
    setLastPicked(pickedRange)
    if (pickedRange) {
      const { day, startMinutes, endMinutes } = pickedRange
      setValues((v) => ({ ...v, day, startMinutes, endMinutes }))
      setSelectedDays(pickedRange.days)
    }
  }
  const days = selectedDays
  const toggleDay = (d: DayIndex) => {
    if (selectedDays.includes(d)) {
      if (selectedDays.length === 1) return // pelo menos um dia
      const next = selectedDays.filter((x) => x !== d)
      setSelectedDays(next)
      // O dia "principal" (o bloco provisório ao criar, ou para onde vai a atividade ao editar) saiu: passa para outro.
      if (values.day === d) set('day', next[0])
    } else {
      setSelectedDays([...selectedDays, d].sort((a, b) => a - b))
    }
  }

  const { startMinutes: DAY_START, endMinutes: DAY_END } = grid
  // Mantém o dia atual na lista mesmo que tenha sido desabilitado (o erro de validação explica).
  const dayOptions = [...new Set([...grid.days, ...days])].sort((a, b) => a - b)
  const set = <K extends keyof ActivityFormValues>(key: K, value: ActivityFormValues[K]) =>
    setValues((v) => ({ ...v, [key]: value }))

  const { day, startMinutes, endMinutes } = values
  const daysKey = days.join(',')
  useEffect(() => {
    onRangeChange?.({ day, startMinutes, endMinutes }, days)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day, startMinutes, endMinutes, daysKey])

  // Valida cada dia escolhido (com vários, a mensagem diz em qual dia está o problema).
  const error = days.reduce<string | null>((found, d) => {
    if (found) return found
    const message = validate({ ...values, day: d })
    return message && days.length > 1 ? `${DAYS[d]}: ${message}` : message
  }, null)
  const conflicts = error ? 0 : days.reduce<number>((sum, d) => sum + (countConflicts?.({ ...values, day: d }) ?? 0), 0)
  const warning =
    conflicts === 0 ? null : `Conflito com ${conflicts} ${conflicts === 1 ? 'atividade' : 'atividades'}`
  // Nenhuma categoria escolhida (nova atividade) ou a escolhida foi excluída: fica sem, e é preciso escolher uma.
  const categoryId = categories.some((c) => c.id === values.categoryId) ? values.categoryId : ''
  const canSave = !error && categoryId !== ''

  /*
   * Tela "Categorias" dentro do popover (no lugar do formulário, com uma transição deslizando para o lado), aberta pelo
   * lápis ao lado do campo Categoria: "Nova categoria" no topo e a lista para renomear, trocar a cor, excluir e
   * reordenar, num rascunho salvo ao sair da tela (‹, Esc ou fechando o popover).
   */
  const [view, setView] = useState<'form' | 'categories'>('form')
  /**
   * Tela cujo conteúdo está à mostra: só muda quando a anterior termina de sair (a troca espera a saída). O rodapé
   * segue esta, e não `view`, para aparecer/sumir junto com o conteúdo: assim o popover não muda de altura no meio.
   */
  const [shownView, setShownView] = useState<'form' | 'categories'>('form')
  /** Nome digitado no campo "Nova categoria". */
  const [newName, setNewName] = useState('')
  /** Cor escolhida para a nova categoria (undefined = a sugerida, a próxima livre da paleta). */
  const [newColor, setNewColor] = useState<string | undefined>()
  const [categoriesDraft, setCategoriesDraft] = useState<Category[]>([])
  const [savedCategoryIds, setSavedCategoryIds] = useState<ReadonlySet<string>>(new Set())
  // A tela de categorias fica com a mesma altura do formulário (o popover não muda de tamanho ao trocar);
  // com muitas categorias, a lista rola por dentro.
  const formRef = useRef<HTMLFormElement>(null)
  const [formHeight, setFormHeight] = useState<number | undefined>()
  /** Altura do rodapé do formulário: a tela de categorias não tem rodapé e ocupa o lugar dele. */
  const [footerHeight, setFooterHeight] = useState(0)
  const isNewCategory = (c: Category) => !savedCategoryIds.has(c.id)
  /** Abre a tela Categorias com um rascunho da lista atual. */
  function openCategories() {
    setFormHeight(formRef.current?.offsetHeight)
    // (o rodapé é o elemento logo depois da área rolável que contém o formulário)
    const footer = formRef.current?.parentElement?.parentElement?.nextElementSibling
    setFooterHeight(footer instanceof HTMLElement ? footer.offsetHeight : 0)
    setNewName('')
    setNewColor(undefined)
    setCategoriesDraft(categories.map((c) => ({ ...c })))
    setSavedCategoryIds(new Set(categories.map((c) => c.id)))
    setView('categories')
  }
  /** Salva o rascunho (só se algo mudou). Categorias que já existiam e ficaram sem nome mantêm o nome anterior. */
  const commitCategories = () => {
    const next = categoriesToSave(categoriesDraft, isNewCategory, categories)
    const changed =
      next.length !== categories.length ||
      next.some((c, i) => c.id !== categories[i].id || c.name !== categories[i].name || c.color !== categories[i].color)
    if (changed) onSaveCategories(next)
    return next
  }
  /** Salva e volta ao formulário; se alguma categoria foi criada, a última criada passa a ser a escolhida. */
  const leaveCategories = () => {
    const created = commitCategories().filter(isNewCategory).at(-1)
    if (created) setValues((v) => ({ ...v, categoryId: created.id }))
    setView('form')
  }
  const categoryOptions = categories.map((c) => ({ value: c.id, label: c.name, color: c.color }))

  // Ajusta a altura da descrição ao conteúdo (uma linha quando vazia).
  // O popover monta o campo depois (portal/animação), então usa um ref de callback e reajusta quando ele
  // aparece, quando o texto muda e quando a largura muda (a quebra de linha depende dela).
  const [descEl, setDescEl] = useState<HTMLTextAreaElement | null>(null)
  useLayoutEffect(() => {
    if (descEl) fitTextarea(descEl)
  }, [descEl, values.description])
  useEffect(() => {
    if (!descEl) return
    let width = descEl.clientWidth
    const ro = new ResizeObserver(() => {
      if (descEl.clientWidth === width) return
      width = descEl.clientWidth
      fitTextarea(descEl)
    })
    ro.observe(descEl)
    document.fonts?.ready.then(() => fitTextarea(descEl))
    return () => ro.disconnect()
  }, [descEl])

  const submit = () => {
    if (canSave)
      onSave({ ...values, categoryId, description: values.description.trim(), days: selectedDays })
  }

  const label = mode === 'create' ? 'Nova atividade' : 'Editar atividade'
  const formFooter = (
    <>
      {/* À esquerda dos botões: a duração (ou o erro / o aviso de conflito). */}
      <p
        className={cn(
          'min-w-0 flex-1 text-sm',
          error ? 'font-medium text-red-600' : warning ? 'font-medium text-amber-700' : 'text-(--theme-text-500)',
        )}
        role={error || warning ? 'alert' : undefined}
      >
        {error ?? warning ?? `Duração: ${formatDuration(values.endMinutes - values.startMinutes)}`}
      </p>
      <button type="button" onClick={onClose} className="btn btn-secondary btn-sm">
        Cancelar
      </button>
      <button type="submit" form="activity-form" disabled={!canSave} className="btn btn-primary btn-sm">
        {mode === 'create' ? 'Criar' : 'Salvar'}
      </button>
    </>
  )
  const form = (
    <form
      id="activity-form"
      ref={formRef}
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
      className="space-y-5"
    >
      {/* Categoria: lista suspensa com busca (digitar um nome que não existe oferece criar). Gerenciar as categorias:
          botão no cabeçalho, ao lado da lixeira. */}
      <Select
        id="activity-category"
        label="Categoria"
        labelClassName="sr-only"
        icon={<Tag size={16} />}
        placeholder="Categoria"
        value={categoryId}
        options={categoryOptions}
        onChange={(id) => set('categoryId', id)}
        searchPlaceholder="Buscar ou adicionar categoria…"
        emptyMessage={categories.length === 0 ? 'Nenhuma categoria ainda. Digite um nome para criar.' : undefined}
        onCreate={(name) => onCreateCategory(name)}
        createLabel={(name) => `Criar categoria “${name}”`}
      />

      <div className="relative">
        <TextAlignStart
          aria-hidden
          size={16}
          className="pointer-events-none absolute top-4.5 left-0.5 -translate-y-1/2 text-(--theme-text-400)"
        />
        {/* Começa com uma linha e cresce com o texto; Enter quebra a linha, Ctrl/⌘+Enter salva. */}
        <textarea
          id="activity-desc"
          ref={setDescEl}
          rows={1}
          className="input block resize-none overflow-hidden py-2! pl-7!"
          aria-label="Descrição (opcional)"
          placeholder="Descrição (opcional)"
          value={values.description}
          maxLength={120}
          onChange={(e) => set('description', e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault()
              submit()
            }
          }}
        />
      </div>

      {/*
          Dia: bolinhas, uma por dia da grade; várias podem ser marcadas (caixas de seleção).
        */}
      <fieldset>
        <legend className="sr-only">Dias (um ou mais)</legend>
        <div className="flex flex-wrap gap-1.5">
          {dayOptions.map((d) => {
            const checked = days.includes(d)
            return (
              <TooltipButton
                key={d}
                render={<label />}
                content={DAYS[d]}
                side="top"
                className={cn(
                  'grid size-10 cursor-pointer place-items-center rounded-full text-xs font-medium ring-1 transition-colors has-focus-visible:ring-2 has-focus-visible:ring-offset-1',
                  checked
                    ? 'bg-(--theme-accent) text-white ring-(--theme-accent)'
                    : 'text-(--theme-text-600) ring-slate-200 hover:bg-slate-50 has-focus-visible:ring-slate-400',
                )}
              >
                <input
                  type="checkbox"
                  name="activity-day"
                  className="sr-only"
                  value={d}
                  checked={checked}
                  onChange={() => toggleDay(d)}
                  aria-label={DAYS[d]}
                />
                {DAY_SHORT[d]}
              </TooltipButton>
            )
          })}
        </div>
      </fieldset>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Select
            id="activity-start"
            label="Início"
            labelClassName="sr-only"
            icon={<Clock size={16} />}
            value={String(values.startMinutes)}
            options={timeSelectOptions(DAY_START, DAY_END - STEP)}
            onChange={(v) => {
              const start = Number(v)
              setValues((current) => ({
                ...current,
                startMinutes: start,
                // Mantém a duração quando possível.
                endMinutes: Math.min(DAY_END, start + Math.max(STEP, current.endMinutes - current.startMinutes)),
              }))
            }}
            popupMinWidth="min-w-32"
          />
        </div>
        <div>
          <Select
            id="activity-end"
            label="Fim"
            labelClassName="sr-only"
            icon={<ClockCheck size={16} />}
            value={String(values.endMinutes)}
            options={timeSelectOptions(values.startMinutes + STEP, DAY_END)}
            onChange={(v) => set('endMinutes', Number(v))}
            popupMinWidth="min-w-32"
          />
        </div>
      </div>

    </form>
  )

  /**
   * Campo "Nova categoria": uma caixa preenchida (diferente das linhas sublinhadas das categorias já criadas, para ler
   * como "adicionar"), com a bolinha da cor (abre a paleta; começa na cor sugerida), o nome e o botão +. Com o foco, a
   * caixa fica branca com o contorno na cor de destaque. Fica fixa no topo enquanto a lista rola.
   */
  const categoryNameField = (
    value: string,
    setValue: (v: string) => void,
    color: string,
    setColor: (color: string) => void,
    submit: () => void,
  ) => (
    <div className="sticky top-0 z-10 -mx-1 bg-white px-1 pb-3">
      <div className="flex items-center gap-2 rounded-xl bg-slate-100 p-1.5 pl-2 ring-1 ring-transparent transition focus-within:bg-white focus-within:ring-(--theme-accent)">
        <ColorPalettePicker
          colors={CATEGORY_COLORS}
          value={color}
          onChange={(next) => next && setColor(next)}
          heading="Cor da categoria"
          label="Cor da nova categoria"
          triggerClassName="size-7 shrink-0 cursor-pointer rounded-full ring-1 ring-black/10 outline-none focus-visible:ring-2 focus-visible:ring-slate-500 aria-expanded:ring-2 aria-expanded:ring-slate-900 aria-expanded:ring-offset-1"
          trigger={<span className="block size-full rounded-full" style={{ backgroundColor: color }} aria-hidden />}
        />
        <input
          className="h-8 min-w-0 flex-1 bg-transparent text-sm text-(--theme-text-900) outline-none placeholder:text-(--theme-text-500)"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return
            e.preventDefault()
            submit()
          }}
          autoFocus
          data-autofocus
          maxLength={60}
          placeholder="Nova categoria"
          aria-label="Nome da nova categoria"
        />
        {/* Botão principal redondo só com o + */}
        <TooltipButton
          onClick={submit}
          disabled={!value.trim()}
          content="Adicionar categoria (Enter)"
          side="bottom"
          aria-label="Adicionar categoria"
          className="btn btn-primary size-8 min-h-8 shrink-0 px-0"
        >
          <Plus size={16} />
        </TooltipButton>
      </div>
    </div>
  )

  // "Nova categoria" no topo, com o botão + (Enter também adiciona).
  const addNewCategory = () => {
    const name = newName.trim()
    if (!name) return
    setCategoriesDraft((list) => addBlankCategory(list, name, newColor))
    setNewName('')
    // A próxima volta a sugerir a próxima cor livre.
    setNewColor(undefined)
  }
  const newCategoryField = categoryNameField(
    newName,
    setNewName,
    newColor ?? nextCategoryColor(categoriesDraft),
    setNewColor,
    addNewCategory,
  )
  const categoriesContent = (
    // Alinhado ao formulário: mesmo início no topo e nas laterais. O -m-1/p-1 só dá espaço para o anel de foco não ser
    // cortado pela rolagem (os +8px na altura compensam a margem negativa, para não mudar o tamanho do popover).
    <div
      className="-m-1 overflow-y-auto p-1"
      style={{ height: formHeight === undefined ? undefined : formHeight + 8 + footerHeight }}
    >
      {newCategoryField}
      <CategoriesEditor
        draft={categoriesDraft}
        setDraft={setCategoriesDraft}
        isNew={isNewCategory}
        activities={activities}
      />
    </div>
  )
  const inCategories = view === 'categories'
  return (
    <AnchoredPopover
      open={open}
      onClosed={onClosed}
      label={inCategories ? 'Categorias' : label}
      onClose={() => {
        if (inCategories) commitCategories()
        onClose()
      }}
      getAnchor={getAnchor}
      back={
        inCategories
          ? // Só o ‹ (salva e volta ao formulário) e o título, sem o ×.
            { title: 'Categorias', onBack: leaveCategories, hideClose: true }
          : undefined
      }
      actions={
        <>
          <TooltipButton
            onClick={openCategories}
            content="Gerenciar categorias"
            side="bottom"
            className="btn-icon"
            aria-label="Gerenciar categorias"
          >
            <Tags size={16} />
          </TooltipButton>
          {onDelete && (
            <TooltipButton
              onClick={onDelete}
              content="Excluir atividade (Delete)"
              side="bottom"
              className="btn-icon hover:bg-red-50 hover:text-red-600"
              aria-label="Excluir atividade"
            >
              <Trash2 size={16} />
            </TooltipButton>
          )}
        </>
      }
      footer={
        shownView === 'form' && <div className="flex w-full flex-wrap items-center gap-2">{formFooter}</div>
      }
    >
      <Slide view={view} onExitComplete={() => setShownView(view)}>
        {inCategories ? categoriesContent : form}
      </Slide>
    </AnchoredPopover>
  )
}

/** Direção da transição: indo para "Categorias" desliza para a esquerda; voltando, para a direita. */
const slideVariants = {
  enter: (dir: number) => ({ x: dir * 24, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (dir: number) => ({ x: -dir * 24, opacity: 0 }),
}

/** Troca animada do conteúdo interno do popover (formulário ⇄ categorias). */
function Slide({
  view,
  className,
  onExitComplete,
  children,
}: {
  view: 'form' | 'categories'
  className?: string
  onExitComplete?: () => void
  children: ReactNode
}) {
  const dir = view === 'categories' ? 1 : -1
  return (
    <AnimatePresence mode="wait" initial={false} custom={dir} onExitComplete={onExitComplete}>
      <motion.div
        key={view}
        custom={dir}
        variants={slideVariants}
        initial="enter"
        animate="center"
        exit="exit"
        transition={{ duration: 0.09, ease: 'easeOut' }}
        className={className}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  )
}

/** Altura do textarea igual à do conteúdo (borda incluída). */
function fitTextarea(el: HTMLTextAreaElement) {
  el.style.height = 'auto'
  el.style.height = `${el.scrollHeight + (el.offsetHeight - el.clientHeight)}px`
}
