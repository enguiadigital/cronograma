import { Check, Clock, ClockCheck, Plus, Search, Tag, TextAlignStart, Trash2 } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { cn } from '../lib/misc'
import { addBlankCategory, categoriesToSave } from '../lib/settingsDraft'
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
  const category = categories.find((c) => c.id === categoryId)

  /*
   * Tela "Categorias" dentro do popover (no lugar do formulário, com uma transição deslizando para o lado), aberta
   * pelo campo Categoria. Escolher: busca + lista (clique escolhe e volta ao formulário; sem resultado, cria com o
   * nome buscado). "Organizar" (no lugar do ×): renomear, trocar a cor, excluir e reordenar, num rascunho salvo ao
   * concluir ou ao sair da tela (‹, Esc ou fechando o popover).
   */
  const [view, setView] = useState<'form' | 'categories'>('form')
  /**
   * Tela cujo conteúdo está à mostra: só muda quando a anterior termina de sair (a troca espera a saída). O rodapé
   * segue esta, e não `view`, para aparecer/sumir junto com o conteúdo: assim o popover não muda de altura no meio.
   */
  const [shownView, setShownView] = useState<'form' | 'categories'>('form')
  const [organizing, setOrganizing] = useState(false)
  const [query, setQuery] = useState('')
  /** Nome digitado na tela "Primeira categoria" (quando ainda não há nenhuma). */
  const [firstName, setFirstName] = useState('')
  /** Nome digitado no campo "Nova categoria" do rodapé do modo Editar. */
  const [newName, setNewName] = useState('')
  /** Resultado destacado pelas setas na busca (-1 = nenhum; Enter então escolhe o primeiro). */
  const [activeIndex, setActiveIndex] = useState(-1)
  const [categoriesDraft, setCategoriesDraft] = useState<Category[]>([])
  const [savedCategoryIds, setSavedCategoryIds] = useState<ReadonlySet<string>>(new Set())
  // A tela de categorias fica com a mesma altura do formulário (o popover não muda de tamanho ao trocar);
  // com muitas categorias, a lista rola por dentro.
  const formRef = useRef<HTMLFormElement>(null)
  const [formHeight, setFormHeight] = useState<number | undefined>()
  /** Altura do rodapé do formulário: a tela de categorias não tem rodapé e ocupa o lugar dele. */
  const [footerHeight, setFooterHeight] = useState(0)
  const isNewCategory = (c: Category) => !savedCategoryIds.has(c.id)
  function openCategories() {
    setFormHeight(formRef.current?.offsetHeight)
    // (o rodapé é o elemento logo depois da área rolável que contém o formulário)
    const footer = formRef.current?.parentElement?.parentElement?.nextElementSibling
    setFooterHeight(footer instanceof HTMLElement ? footer.offsetHeight : 0)
    setQuery('')
    setActiveIndex(-1)
    setFirstName('')
    setOrganizing(false)
    setView('categories')
  }
  /** Entra no modo Editar (rascunho da lista atual). */
  function startOrganizing() {
    setNewName('')
    setCategoriesDraft(categories.map((c) => ({ ...c })))
    setSavedCategoryIds(new Set(categories.map((c) => c.id)))
    setOrganizing(true)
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
  /** Sai do modo Organizar salvando; se alguma categoria foi criada, a última criada passa a ser a escolhida. */
  const finishOrganizing = () => {
    const created = commitCategories().filter(isNewCategory).at(-1)
    if (created) setValues((v) => ({ ...v, categoryId: created.id }))
    setOrganizing(false)
  }
  const leaveCategories = () => {
    if (organizing) finishOrganizing()
    setView('form')
  }
  const pickCategory = (id: string) => {
    set('categoryId', id)
    setView('form')
  }

  // Busca: sem diferenciar maiúsculas nem acentos.
  const normalize = (text: string) =>
    text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR').trim()
  const search = normalize(query)
  const filtered = search ? categories.filter((c) => normalize(c.name).includes(search)) : categories
  const exactMatch = categories.some((c) => normalize(c.name) === search)
  const showCreate = search !== '' && !exactMatch
  const createFromSearch = () => {
    onCreateCategory(query.trim())
    setView('form')
  }
  const noCategories = categories.length === 0
  const createFirst = () => {
    if (!firstName.trim()) return
    onCreateCategory(firstName.trim())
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
      {/* Categoria: campo que abre a tela "Categorias" (escolher, buscar e organizar). */}
      <button
        type="button"
        id="activity-category"
        onClick={openCategories}
        aria-label={`Categoria: ${category?.name ?? 'nenhuma'}`}
        className="input flex cursor-pointer items-center gap-2 text-left"
      >
        <Tag size={16} aria-hidden className="shrink-0 text-(--theme-text-400)" />
        {category ? (
          <>
            <span aria-hidden className="size-3 shrink-0 rounded-full" style={{ backgroundColor: category.color }} />
            <span className="min-w-0 flex-1 truncate">{category.name}</span>
          </>
        ) : (
          <span className="min-w-0 flex-1 truncate text-(--theme-text-400)">Categoria</span>
        )}
      </button>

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

  const categoryList = (
    <>
      {/* Busca (fica no topo enquanto a lista rola; sem nenhuma categoria, não aparece). Enter escolhe o primeiro
          resultado ou cria com o nome buscado. */}
      {categories.length > 0 && (
        <div className="sticky top-0 z-10 -mx-1 bg-white px-1 pb-2">
          <div className="relative">
            <Search
              size={16}
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-0.5 -translate-y-1/2 text-(--theme-text-400)"
            />
            <input
              className="input pl-7!"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setActiveIndex(-1)
              }}
              // ↑/↓ percorrem os resultados (e o "Criar categoria", se houver); Enter escolhe o destacado (ou o primeiro).
              role="combobox"
              aria-expanded
              aria-controls="category-results"
              aria-activedescendant={activeIndex >= 0 ? `category-result-${activeIndex}` : undefined}
              onKeyDown={(e) => {
                const count = filtered.length + (showCreate ? 1 : 0)
                if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                  e.preventDefault()
                  if (count === 0) return
                  const step = e.key === 'ArrowDown' ? 1 : -1
                  const next = activeIndex < 0 ? (step === 1 ? 0 : count - 1) : (activeIndex + step + count) % count
                  setActiveIndex(next)
                  document.getElementById(`category-result-${next}`)?.scrollIntoView({ block: 'nearest' })
                  return
                }
                if (e.key !== 'Enter') return
                e.preventDefault()
                const index = activeIndex >= 0 ? activeIndex : 0
                if (filtered[index]) pickCategory(filtered[index].id)
                else if (showCreate) createFromSearch()
              }}
              autoFocus
              data-autofocus
              maxLength={60}
              placeholder="Buscar ou adicionar categoria…"
              aria-label="Buscar categoria"
            />
          </div>
        </div>
      )}
      <ul id="category-results" role="listbox" aria-label="Categorias" className="space-y-0.5">
        {filtered.map((c, i) => {
          const selected = c.id === categoryId
          return (
            <li key={c.id} id={`category-result-${i}`} role="option" aria-selected={selected}>
              <button
                type="button"
                tabIndex={-1}
                onClick={() => pickCategory(c.id)}
                onPointerMove={() => activeIndex !== -1 && activeIndex !== i && setActiveIndex(i)}
                className={cn(
                  'flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2 py-2 text-left text-sm outline-none hover:bg-slate-100 focus-visible:bg-slate-100',
                  selected ? 'font-medium text-(--theme-text-900)' : 'text-(--theme-text-700)',
                  activeIndex === i && 'bg-slate-100',
                )}
              >
                <span aria-hidden className="size-3 shrink-0 rounded-full" style={{ backgroundColor: c.color }} />
                <span className="min-w-0 flex-1 truncate">{c.name}</span>
                {selected && <Check size={15} aria-hidden className="shrink-0" />}
              </button>
            </li>
          )
        })}
      </ul>
      {showCreate && (
        <button
          type="button"
          id={`category-result-${filtered.length}`}
          tabIndex={-1}
          onClick={createFromSearch}
          className={cn(
            'mt-0.5 flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2 py-2 text-left text-sm text-(--theme-text-700) outline-none hover:bg-slate-100 focus-visible:bg-slate-100',
            activeIndex === filtered.length && 'bg-slate-100',
          )}
        >
          <Plus size={15} aria-hidden className="shrink-0" />
          <span className="min-w-0 flex-1 truncate">Criar categoria “{query.trim()}”</span>
        </button>
      )}
    </>
  )

  /** Campo "Nova categoria" (ícone de etiqueta + botão + principal): fixo no topo enquanto a lista rola. */
  const categoryNameField = (value: string, setValue: (v: string) => void, submit: () => void) => (
    <div className="sticky top-0 z-10 -mx-1 flex items-center gap-2 bg-white px-1 pb-3">
      <div className="relative min-w-0 flex-1">
        <Tag
          size={16}
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-0.5 -translate-y-1/2 text-(--theme-text-400)"
        />
        <input
          className="input pl-7!"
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
      </div>
      {/* Botão principal redondo só com o + (mesma altura do campo). */}
      <TooltipButton
        onClick={submit}
        disabled={!value.trim()}
        content="Adicionar categoria (Enter)"
        side="bottom"
        aria-label="Adicionar categoria"
        className="btn btn-primary size-9 shrink-0 px-0"
      >
        <Plus size={16} />
      </TooltipButton>
    </div>
  )

  // Sem nenhuma categoria: o mesmo campo do modo Editar no topo e, abaixo, o aviso. Criar já escolhe a categoria e
  // volta ao formulário.
  const firstCategory = (
    <>
      {categoryNameField(firstName, setFirstName, createFirst)}
      <p className="py-6 text-center text-sm text-(--theme-text-500)">
        Nenhuma categoria ainda. Digite um nome acima para criar a primeira.
      </p>
    </>
  )

  // Modo Editar: "Nova categoria" no topo (como a busca), com o botão + (Enter também adiciona).
  const addNewCategory = () => {
    const name = newName.trim()
    if (!name) return
    setCategoriesDraft((list) => addBlankCategory(list, name))
    setNewName('')
  }
  const newCategoryField = categoryNameField(newName, setNewName, addNewCategory)
  const categoriesContent = (
    // Alinhado ao formulário: mesmo início no topo e nas laterais. O -m-1/p-1 só dá espaço para o anel de foco não ser
    // cortado pela rolagem (os +8px na altura compensam a margem negativa, para não mudar o tamanho do popover).
    <div
      className="-m-1 overflow-y-auto p-1"
      style={{ height: formHeight === undefined ? undefined : formHeight + 8 + footerHeight }}
    >
      {/* Troca entre escolher e editar (Editar / Concluir): um fade rápido. */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={organizing ? 'edit' : 'pick'}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.09, ease: 'easeOut' }}
        >
          {organizing ? (
            <>
              {newCategoryField}
              <CategoriesEditor
                draft={categoriesDraft}
                setDraft={setCategoriesDraft}
                isNew={isNewCategory}
                activities={activities}
              />
            </>
          ) : noCategories ? (
            firstCategory
          ) : (
            categoryList
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  )
  // No lugar do ×: Editar, que vira Concluir enquanto edita (o conteúdo troca no lugar, sem mudar de tela).
  const organizeButton = (
    <button
      type="button"
      onClick={() => (organizing ? finishOrganizing() : startOrganizing())}
      // Mesmo tamanho dos botões do rodapé (btn-sm); Editar e Concluir no estilo ghost (sem fundo).
      className="btn btn-ghost btn-sm"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={organizing ? 'done' : 'edit'}
          className="block"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.09, ease: 'easeOut' }}
        >
          {organizing ? 'Concluir' : 'Editar'}
        </motion.span>
      </AnimatePresence>
    </button>
  )

  const inCategories = view === 'categories'
  return (
    <AnchoredPopover
      open={open}
      onClosed={onClosed}
      label={inCategories ? 'Categorias' : label}
      onClose={() => {
        if (inCategories && organizing) commitCategories()
        onClose()
      }}
      getAnchor={getAnchor}
      back={
        inCategories
          ? // Mesmo cabeçalho ao editar: ‹ (salva e volta ao formulário), título e Editar/Concluir.
            {
              title: 'Categorias',
              onBack: leaveCategories,
              action: noCategories ? undefined : organizeButton,
              // Sem nenhuma categoria (só o campo para criar a primeira): sem o ×.
              hideClose: noCategories,
            }
          : undefined
      }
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
