import { Clock, ClockCheck, Pencil, Plus, Tag, TextAlignStart, Trash2 } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { cn } from '../lib/misc'
import { categoriesInvalid, categoriesToSave, addBlankCategory } from '../lib/settingsDraft'
import { DAYS, DAY_SHORT, STEP, formatDuration, timeSelectOptions } from '../lib/time'
import type { Activity, DayIndex, GridSettings, Category, TimeRange } from '../types'
import { CategoriesEditor } from './CategoriesEditor'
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
  /** Retorna a mensagem de erro, ou null se o intervalo for válido. */
  validate: (range: TimeRange) => string | null
  onSave: (values: ActivityFormValues) => void
  onDelete?: () => void
  onClose: () => void
  /** Elemento da grade ao qual o popover se ancora (a atividade, ou o bloco provisório ao criar). */
  getAnchor: () => Element | null
  /** Avisa mudanças de dia/horário (para os blocos provisórios acompanharem); `days` = todos os dias. */
  onRangeChange?: (range: TimeRange, days: DayIndex[]) => void
  /** Salva as categorias editadas na tela "Categorias" do próprio popover (botão ⚙ ao lado da categoria). */
  onSaveCategories: (categories: Category[]) => void
  /** Todas as atividades (para avisar ao excluir uma categoria em uso). */
  activities: Activity[]
  /** Cria na hora uma categoria com o nome buscado (que depois chega em `selectCategoryId`). */
  onCreateCategory: (name: string) => void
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
    categoryId: categories.some((c) => c.id === initial.categoryId) ? initial.categoryId : (categories[0]?.id ?? ''),
  }))
  // Quando uma categoria é criada a partir da busca, ela passa a ser a escolhida
  // (ajuste de estado durante a renderização, quando a prop muda).
  const [lastSelectTypeId, setLastSelectTypeId] = useState(selectCategoryId)
  if (selectCategoryId !== lastSelectTypeId) {
    setLastSelectTypeId(selectCategoryId)
    if (selectCategoryId) setValues((v) => ({ ...v, categoryId: selectCategoryId }))
  }

  /** Vários dias podem ser escolhidos (ao criar, uma atividade em cada; ao editar, cópias nos dias extras). */
  const [selectedDays, setSelectedDays] = useState<DayIndex[]>(() => [initial.day])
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
  // Se a categoria escolhida foi excluída no gerenciador, usa a primeira disponível.
  const categoryId = categories.some((c) => c.id === values.categoryId) ? values.categoryId : (categories[0]?.id ?? '')
  const canSave = !error && categoryId !== ''
  const categoryOptions = useMemo(
    () => categories.map((c) => ({ value: c.id, label: c.name, color: c.color })),
    [categories],
  )

  /*
   * Tela "Categorias" dentro do popover (no lugar do formulário, com uma transição deslizando para o lado):
   * edita um rascunho das categorias, aplicado em "Salvar"; ‹, Cancelar ou Esc voltam ao formulário.
   */
  const [view, setView] = useState<'form' | 'categories'>('form')
  const [categoriesDraft, setCategoriesDraft] = useState<Category[]>([])
  const [savedCategoryIds, setSavedCategoryIds] = useState<ReadonlySet<string>>(new Set())
  // A tela de categorias fica com a mesma altura do formulário (o popover não muda de tamanho ao trocar);
  // com muitas categorias, a lista rola por dentro.
  const formRef = useRef<HTMLFormElement>(null)
  const [formHeight, setFormHeight] = useState<number | undefined>()
  const isNewCategory = (c: Category) => !savedCategoryIds.has(c.id)
  const draftInvalid = categoriesInvalid(categoriesDraft, isNewCategory)
  function openCategories() {
    setFormHeight(formRef.current?.offsetHeight)
    setCategoriesDraft(categories.map((c) => ({ ...c })))
    setSavedCategoryIds(new Set(categories.map((c) => c.id)))
    setView('categories')
  }
  const saveCategoriesDraft = () => {
    if (draftInvalid) return
    onSaveCategories(categoriesToSave(categoriesDraft, isNewCategory))
    setView('form')
  }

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
      <button type="button" onClick={onClose} className="btn btn-secondary btn-sm ml-auto">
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
      {/*
          O ✎ (gerenciar categorias) fica por cima do lado direito do campo, como se estivesse dentro dele: a linha de
          baixo do campo passa também por baixo do botão. Sem nenhuma categoria, o campo continua aqui: digitar um nome
          oferece "Criar categoria".
       */}
      <div className="relative">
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
          onCreate={onCreateCategory}
          createLabel={(name) => `Criar categoria “${name}”`}
          triggerClassName="pr-9!"
          hideChevron
        />
        <TooltipButton
          onClick={openCategories}
          content="Gerenciar categorias"
          side="top"
          className="btn-icon absolute top-1/2 right-0 size-8 -translate-y-1/2"
          aria-label="Gerenciar categorias"
        >
          <Pencil size={16} />
        </TooltipButton>
      </div>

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

      <p
        className={cn('text-sm', error ? 'font-medium text-red-600' : 'text-(--theme-text-500)')}
        role={error ? 'alert' : undefined}
      >
        {error ?? `Duração: ${formatDuration(values.endMinutes - values.startMinutes)}`}
      </p>
    </form>
  )

  const categoriesContent = (
    // Alinhado ao formulário: mesmo início no topo e nas laterais. O -m-1/p-1 só dá espaço para o anel de foco não ser
    // cortado pela rolagem (os +8px na altura compensam a margem negativa, para não mudar o tamanho do popover).
    <div className="-m-1 overflow-y-auto p-1" style={{ height: formHeight === undefined ? undefined : formHeight + 8 }}>
      <CategoriesEditor draft={categoriesDraft} setDraft={setCategoriesDraft} isNew={isNewCategory} activities={activities} />
      <button type="button" onClick={() => setCategoriesDraft(addBlankCategory)} className="btn btn-secondary mt-3">
        <Plus size={16} /> Nova categoria
      </button>
    </div>
  )
  const categoriesFooter = (
    <>
      <button type="button" onClick={() => setView('form')} className="btn btn-secondary btn-sm ml-auto">
        Cancelar
      </button>
      <button type="button" onClick={saveCategoriesDraft} disabled={draftInvalid} className="btn btn-primary btn-sm">
        Salvar
      </button>
    </>
  )

  const inCategories = view === 'categories'
  return (
    <AnchoredPopover
      open={open}
      onClosed={onClosed}
      label={inCategories ? 'Categorias' : label}
      onClose={onClose}
      getAnchor={getAnchor}
      back={inCategories ? { title: 'Categorias', onBack: () => setView('form') } : undefined}
      actions={
        onDelete && (
          <TooltipButton
            onClick={onDelete}
            content="Excluir atividade (Delete)"
            side="bottom"
            className="btn-icon hover:bg-red-50 hover:text-red-600"
            aria-label="Excluir atividade"
          >
            <Trash2 size={16} />
          </TooltipButton>
        )
      }
      footer={
        <Slide view={view} className="flex w-full flex-wrap items-center gap-2">
          {inCategories ? categoriesFooter : formFooter}
        </Slide>
      }
    >
      <Slide view={view}>{inCategories ? categoriesContent : form}</Slide>
    </AnchoredPopover>
  )
}

/** Direção da transição: indo para "Categorias" desliza para a esquerda; voltando, para a direita. */
const slideVariants = {
  enter: (dir: number) => ({ x: dir * 40, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (dir: number) => ({ x: -dir * 40, opacity: 0 }),
}

/** Troca animada do conteúdo interno do popover (formulário ⇄ categorias). */
function Slide({ view, className, children }: { view: 'form' | 'categories'; className?: string; children: ReactNode }) {
  const dir = view === 'categories' ? 1 : -1
  return (
    <AnimatePresence mode="wait" initial={false} custom={dir}>
      <motion.div
        key={view}
        custom={dir}
        variants={slideVariants}
        initial="enter"
        animate="center"
        exit="exit"
        transition={{ duration: 0.16, ease: 'easeOut' }}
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
