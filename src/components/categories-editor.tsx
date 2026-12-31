import { GripVertical, Plus, Trash2, X } from 'lucide-react'
import { Reorder, useDragControls } from 'motion/react'
import { useLayoutEffect, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import { cn } from '../lib/misc'
import { CATEGORY_COLORS, nextCategoryColor } from '../lib/palette'
import { addBlankCategory } from '../lib/settings-draft'
import { ColorPalettePicker } from './color-palette-picker'
import { TooltipButton } from './tooltip'
import { useConfirm } from '../hooks/use-confirm'
import type { Activity, Category } from '../types'

type Props = {
  categories: Category[]
  /** Nova lista (cada mudança já vale: um passo de desfazer). */
  onChange: (categories: Category[]) => void
  /** Todas as atividades (quantas usam cada categoria; aviso ao excluir uma em uso). */
  activities: Activity[]
  /** Depois de excluir (ex.: o aviso "Categoria excluída"). */
  onRemoved?: (category: Category) => void
  /** Linha nova aberta pelo botão "Nova categoria" (ainda sem nome; só entra na lista com um nome). */
  creating: number | null
  /** Abre (um número novo a cada clique) ou fecha (null) a linha nova. */
  onCreatingChange: (creating: number | null) => void
}

/** Move o item `id` uma posição para cima (-1) ou para baixo (+1). */
function moveBy<T extends { id: string }>(list: T[], id: string, step: -1 | 1): T[] {
  const from = list.findIndex((c) => c.id === id)
  const to = from + step
  if (from === -1 || to < 0 || to >= list.length) return list
  const next = [...list]
  ;[next[from], next[to]] = [next[to], next[from]]
  return next
}

/**
 * A lista das categorias, salva a cada mudança (sem rascunho: o Ctrl+Z desfaz): a alça (⋮⋮) arrasta para reordenar
 * (↑/↓ com ela em foco), a bolinha abre a paleta, o nome parece texto e vira campo no hover/clique (salva com Enter ou
 * ao sair; Esc volta), o interruptor "aceita agendamentos" e excluir (em uso, pede
 * confirmação). A reordenação é animada com o `Reorder` do Motion e só é salva ao soltar. No fim, a linha "Nova
 * categoria" (fixa embaixo enquanto a lista rola): a criada aparece logo acima dela, e o campo continua pronto para a
 * próxima. Sem nenhuma, sugestões para criar com um toque.
 */
export function CategoriesEditor({ categories, onChange, activities, onRemoved, creating, onCreatingChange }: Props) {
  const usage = (categoryId: string) => activities.filter((a) => a.categoryId === categoryId).length
  const update = (id: string, patch: Partial<Category>) =>
    onChange(categories.map((c) => (c.id === id ? { ...c, ...patch } : c)))
  /** Ordem durante o arraste (só local; ao soltar vira um único passo de desfazer). */
  const [dragOrder, setDragOrder] = useState<Category[] | null>(null)
  const dragOrderRef = useRef<Category[] | null>(null)
  const list = dragOrder ?? categories

  const confirm = useConfirm()
  const remove = async (category: Category) => {
    const count = usage(category.id)
    if (
      count > 0 &&
      !(await confirm({
        title: 'Excluir categoria?',
        message: `A categoria “${category.name}” é usada em ${count} atividade(s), que também serão excluídas.`,
        confirmLabel: 'Excluir',
        danger: true,
      }))
    )
      return
    onChange(categories.filter((c) => c.id !== category.id))
    onRemoved?.(category)
  }

  /** A última criada (entra com uma animação e a lista rola até ela). */
  const [addedId, setAddedId] = useState<string | null>(null)
  const add = (name: string, color?: string) => {
    const next = addBlankCategory(categories, name, color)
    setAddedId(next[next.length - 1].id)
    onChange(next)
  }

  const finishDrag = () => {
    const order = dragOrderRef.current
    dragOrderRef.current = null
    setDragOrder(null)
    if (order && order.some((c, i) => c.id !== categories[i]?.id)) onChange(order)
  }

  return (
    <>
      <Reorder.Group
        axis="y"
        values={list}
        onReorder={(next) => {
          dragOrderRef.current = next
          setDragOrder(next)
        }}
        className="divide-y divide-(--theme-border-soft) border-y border-(--theme-border-soft) empty:border-y-0"
      >
        {list.map((c) => (
          <CategoryRow
            key={c.id}
            category={c}
            added={c.id === addedId}
            onChange={(patch) => update(c.id, patch)}
            onRemove={() => void remove(c)}
            onMove={(step) => onChange(moveBy(categories, c.id, step))}
            onDragEnd={finishDrag}
          />
        ))}
      </Reorder.Group>
      {creating !== null && (
        <NewCategoryRow
          key={creating}
          categories={categories}
          onAdd={(name, color, another) => {
            add(name, color)
            onCreatingChange(another ? creating + 1 : null)
          }}
          onCancel={() => onCreatingChange(null)}
        />
      )}
      {categories.length === 0 && creating === null && <Suggestions onPick={(name) => add(name)} />}
    </>
  )
}

/** Sugestões, com a lista vazia: tocar numa cria a categoria (com a próxima cor livre). */
const SUGGESTIONS = ['Atendimento', 'Preparação', 'Reunião', 'Intervalo']

function Suggestions({ onPick }: { onPick: (name: string) => void }) {
  return (
    // Logo embaixo da descrição da seção, alinhado à esquerda.
    <div>
      <p className="text-sm text-(--theme-text-500)">
        Nenhuma categoria ainda. Comece por uma destas ou crie uma Nova categoria.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {SUGGESTIONS.map((name) => (
          <button
            key={name}
            type="button"
            onClick={() => onPick(name)}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 text-sm text-(--theme-text-700) ring-1 ring-(--theme-border) transition outline-none hover:bg-slate-50 hover:ring-(--theme-border-strong) focus-visible:ring-2 focus-visible:ring-(--theme-accent)"
          >
            <Plus size={14} className="text-(--theme-text-400)" />
            {name}
          </button>
        ))}
      </div>
    </div>
  )
}

/** Uma linha da lista: só a alça inicia o arraste (o resto da linha continua clicável e editável). */
function CategoryRow({
  category: c,
  added,
  onChange,
  onRemove,
  onMove,
  onDragEnd,
}: {
  category: Category
  added: boolean
  onChange: (patch: Partial<Category>) => void
  onRemove: () => void
  onMove: (step: -1 | 1) => void
  onDragEnd: () => void
}) {
  const controls = useDragControls()
  const [dragging, setDragging] = useState(false)
  const bookable = c.bookable !== false

  // O nome é editado aqui (`draft`, só durante a edição) e só vai para a lista com Enter ou ao sair do campo (em
  // branco, volta ao de antes; Esc desiste). Fora da edição, mostra o da lista (ex.: depois de um Ctrl+Z).
  const [draft, setDraft] = useState<string | null>(null)
  const commitName = () => {
    const next = draft?.trim()
    setDraft(null)
    if (next && next !== c.name) onChange({ name: next })
  }

  // Recém-criada: a lista rola até ela.
  const rowRef = useRef<HTMLLIElement>(null)
  useLayoutEffect(() => {
    if (added) rowRef.current?.scrollIntoView({ block: 'nearest' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** Teclado: ↑/↓ na alça move a categoria uma posição (a mudança de lugar também é animada). */
  const onHandleKey = (e: ReactKeyboardEvent<HTMLElement>) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
    e.preventDefault()
    const handle = e.currentTarget
    onMove(e.key === 'ArrowUp' ? -1 : 1)
    requestAnimationFrame(() => handle.focus())
  }

  return (
    <Reorder.Item
      ref={rowRef}
      value={c}
      dragListener={false}
      dragControls={controls}
      onDragStart={() => setDragging(true)}
      onDragEnd={() => {
        setDragging(false)
        onDragEnd()
      }}
      // Recém-criada: entra deslizando, com um fundo de destaque que some.
      initial={added ? { opacity: 0, y: -6, backgroundColor: 'rgb(241 245 249)' } : false}
      animate={{ opacity: 1, y: 0, backgroundColor: 'rgb(255 255 255 / 0)' }}
      transition={{ type: 'spring', stiffness: 600, damping: 40, backgroundColor: { duration: 1.2 } }}
      // Durante o arraste a linha "levanta": sombra, fundo branco e um leve aumento.
      whileDrag={{ scale: 1.02, boxShadow: '0 10px 25px -5px rgb(15 23 42 / 0.15)', backgroundColor: '#fff' }}
      className={cn('group relative flex items-center gap-2 px-2 py-2', dragging && 'z-10 rounded-lg')}
    >
      {/* Alça: arraste para reordenar (↑/↓ com ela em foco). Aparece no hover; no toque, sempre. */}
      <span
        role="button"
        tabIndex={0}
        aria-label={`Reordenar ${c.name} (arraste ou use ↑ e ↓)`}
        title="Arraste para reordenar"
        onPointerDown={(e) => {
          if (e.button !== 0) return
          controls.start(e)
        }}
        onKeyDown={onHandleKey}
        className={cn(
          'grid h-9 w-5 shrink-0 touch-none place-items-center rounded text-(--theme-text-400) opacity-0 outline-none transition-opacity group-hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-(--theme-accent) [@media(hover:none)]:opacity-100',
          dragging ? 'cursor-grabbing opacity-100' : 'cursor-grab',
        )}
      >
        <GripVertical size={16} />
      </span>
      <ColorPalettePicker
        colors={CATEGORY_COLORS}
        value={c.color}
        onChange={(color) => color && onChange({ color })}
        heading="Cor da categoria"
        label={`Cor de ${c.name}`}
        triggerClassName="grid size-7 shrink-0 cursor-pointer place-items-center rounded-full outline-none transition hover:scale-110 focus-visible:ring-2 focus-visible:ring-(--theme-accent) focus-visible:ring-offset-2 aria-expanded:ring-2 aria-expanded:ring-slate-900 aria-expanded:ring-offset-2"
        trigger={
          <span
            className="block size-full rounded-full ring-1 ring-black/10 ring-inset"
            style={{ backgroundColor: c.color }}
            aria-hidden
          />
        }
      />
      {/* O nome (parece texto; no hover, um fundo cinza; com o foco, o campo). */}
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <input
          className="h-9 min-w-0 flex-1 rounded-md bg-transparent px-2 text-sm font-medium text-(--theme-text-900) ring-(--theme-accent) outline-none transition hover:bg-slate-50 focus:bg-white focus:ring-2"
          value={draft ?? c.name}
          maxLength={60}
          onFocus={() => setDraft(c.name)}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commitName}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
            else if (e.key === 'Escape') {
              e.preventDefault()
              e.stopPropagation()
              const input = e.currentTarget
              setDraft(null)
              requestAnimationFrame(() => input.blur())
            }
          }}
          placeholder="Nome da categoria"
          aria-label="Nome da categoria"
        />
      </div>
      {/* Aceita agendamentos (padrão: sim): as atividades dela aparecem como horários livres na agenda. */}
      <div className="flex w-24 shrink-0 justify-center max-sm:w-auto">
        <TooltipButton
          role="switch"
          aria-checked={bookable}
          onClick={() => onChange({ bookable: !bookable })}
          content={bookable ? 'Aceita agendamentos' : 'Não aceita agendamentos'}
          side="top"
          aria-label={`${c.name} aceita agendamentos`}
          className={cn(
            'relative h-5 w-9 shrink-0 cursor-pointer rounded-full outline-none transition-colors focus-visible:ring-2 focus-visible:ring-(--theme-accent) focus-visible:ring-offset-2',
            bookable ? 'bg-(--theme-accent)' : 'bg-slate-200 hover:bg-slate-300',
          )}
        >
          <span
            aria-hidden
            className={cn(
              'absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow-sm transition-transform',
              bookable && 'translate-x-4',
            )}
          />
        </TooltipButton>
      </div>
      <TooltipButton
        onClick={onRemove}
        content="Excluir categoria"
        side="top"
        className="btn-icon shrink-0 text-(--theme-text-400) hover:bg-red-50 hover:text-red-600"
        aria-label={`Excluir ${c.name}`}
      >
        <Trash2 size={16} />
      </TooltipButton>
    </Reorder.Item>
  )
}

/**
 * Linha nova (botão "Nova categoria"), no fim da lista e no mesmo alinhamento das outras: a bolinha já na próxima cor
 * livre (clique abre a paleta) e o nome, com o foco. Enter cria e abre outra linha nova logo abaixo (para criar várias
 * seguidas); sair da linha com um nome cria; Esc ou o × desistem. Um nome que já existe não entra (aviso "Já existe").
 */
function NewCategoryRow({
  categories,
  onAdd,
  onCancel,
}: {
  categories: Category[]
  /** `another`: criada com Enter (abre outra linha nova). */
  onAdd: (name: string, color: string, another: boolean) => void
  onCancel: () => void
}) {
  const [name, setName] = useState('')
  /** Cor escolhida na paleta (sem escolha, a próxima livre). */
  const [chosen, setChosen] = useState<string | undefined>()
  const color = chosen ?? nextCategoryColor(categories)
  const trimmed = name.trim()
  const duplicate = trimmed !== '' && categories.some((c) => c.name.trim().toLowerCase() === trimmed.toLowerCase())
  const inputRef = useRef<HTMLInputElement>(null)
  const rowRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    rowRef.current?.scrollIntoView({ block: 'nearest' })
    inputRef.current?.focus()
  }, [])

  const submit = (another: boolean) => {
    if (!trimmed || duplicate) return false
    onAdd(trimmed, color, another)
    return true
  }

  return (
    <div
      ref={rowRef}
      // O foco saiu da linha (e não foi para a paleta da cor): com um nome, cria; sem, continua aberta.
      onBlur={(e) => {
        const to = e.relatedTarget as HTMLElement | null
        if (to && (rowRef.current?.contains(to) || to.closest('[role="dialog"]'))) return
        submit(false)
      }}
      className={cn(
        'flex animate-[preview-in_150ms_ease-out] items-center gap-2 rounded-lg px-2 py-2 ring-1 ring-inset',
        duplicate ? 'bg-red-50/40 ring-red-300' : 'ring-transparent',
      )}
    >
      {/* (no lugar da alça das outras linhas) */}
      <span aria-hidden className="w-5 shrink-0" />
      <ColorPalettePicker
        colors={CATEGORY_COLORS}
        value={color}
        onChange={(next) => {
          if (next) setChosen(next)
          inputRef.current?.focus()
        }}
        heading="Cor da nova categoria"
        label="Cor da nova categoria"
        triggerClassName="grid size-7 shrink-0 cursor-pointer place-items-center rounded-full outline-none transition hover:scale-110 focus-visible:ring-2 focus-visible:ring-(--theme-accent) focus-visible:ring-offset-2 aria-expanded:ring-2 aria-expanded:ring-slate-900 aria-expanded:ring-offset-2"
        trigger={
          <span
            className="block size-full rounded-full ring-1 ring-black/10 ring-inset"
            style={{ backgroundColor: color }}
            aria-hidden
          />
        }
      />
      <input
        ref={inputRef}
        className="h-9 min-w-0 flex-1 rounded-md bg-white px-2 text-sm font-medium text-(--theme-text-900) ring-2 ring-(--theme-accent) outline-none placeholder:font-normal placeholder:text-(--theme-text-500)"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            submit(true)
          } else if (e.key === 'Escape') {
            e.preventDefault()
            e.stopPropagation()
            onCancel()
          }
        }}
        maxLength={60}
        placeholder="Nome da categoria"
        aria-label="Nome da nova categoria"
        aria-invalid={duplicate}
        aria-describedby={duplicate ? 'new-category-error' : undefined}
      />
      {duplicate && (
        <span id="new-category-error" role="alert" className="shrink-0 text-xs text-red-600">
          Já existe
        </span>
      )}
      <TooltipButton
        onClick={onCancel}
        content="Cancelar (Esc)"
        side="top"
        className="btn-icon shrink-0 text-(--theme-text-400)"
        aria-label="Cancelar a nova categoria"
      >
        <X size={16} />
      </TooltipButton>
    </div>
  )
}
