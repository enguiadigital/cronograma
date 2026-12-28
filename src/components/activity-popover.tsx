import { Clock, ClockCheck, Tag, Tags, TextAlignStart, Trash2 } from 'lucide-react'
import { useEffect, useLayoutEffect, useState } from 'react'
import { cn, fitTextarea } from '../lib/misc'
import { DAYS, DAY_SHORT, STEP, formatDuration } from '../lib/time'
import type { DayIndex, GridSettings, Category, TimeRange } from '../types'
import { AnchoredPopover } from './anchored-popover'
import { Select } from './select'
import { TimeField } from './time-field'
import { TooltipButton } from './tooltip'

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
  /** Abre o modal "Gerenciar categorias" (o popover continua aberto embaixo dele). */
  onManageCategories: () => void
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
  onManageCategories,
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
  const warning = conflicts === 0 ? null : `Conflito com ${conflicts} ${conflicts === 1 ? 'atividade' : 'atividades'}`
  // Nenhuma categoria escolhida (nova atividade) ou a escolhida foi excluída: fica sem, e é preciso escolher uma.
  const categoryId = categories.some((c) => c.id === values.categoryId) ? values.categoryId : ''
  const canSave = !error && categoryId !== ''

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
    if (canSave) onSave({ ...values, categoryId, description: values.description.trim(), days: selectedDays })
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
          {/* Hora livre (como no agendamento): qualquer horário dentro da grade; sugestões de 15 em 15 min. */}
          <TimeField
            id="activity-start"
            label="Início"
            icon={<Clock size={16} />}
            value={values.startMinutes}
            min={DAY_START}
            max={DAY_END - 1}
            onChange={(start) => {
              setValues((current) => ({
                ...current,
                startMinutes: start,
                // Mantém a duração quando possível.
                endMinutes: Math.min(DAY_END, start + Math.max(STEP, current.endMinutes - current.startMinutes)),
              }))
            }}
          />
        </div>
        <div>
          <TimeField
            id="activity-end"
            label="Fim"
            icon={<ClockCheck size={16} />}
            value={values.endMinutes}
            min={values.startMinutes + 1}
            max={DAY_END}
            onChange={(end) => set('endMinutes', end)}
          />
        </div>
      </div>
    </form>
  )

  return (
    <AnchoredPopover
      open={open}
      onClosed={onClosed}
      label={label}
      onClose={onClose}
      getAnchor={getAnchor}
      actions={
        <>
          <TooltipButton
            onClick={onManageCategories}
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
      footer={<div className="flex w-full flex-wrap items-center gap-2">{formFooter}</div>}
    >
      {form}
    </AnchoredPopover>
  )
}
