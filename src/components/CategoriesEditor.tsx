import { GripVertical, Trash2 } from 'lucide-react'
import { Reorder, useDragControls } from 'motion/react'
import { useLayoutEffect, useRef, useState } from 'react'
import type { Dispatch, KeyboardEvent as ReactKeyboardEvent, SetStateAction } from 'react'
import { cn } from '../lib/misc'
import { CATEGORY_COLORS } from '../lib/palette'
import { ColorPalettePicker } from './ColorPalettePicker'
import { TooltipButton } from './Tooltip'
import { useConfirm } from '../hooks/useConfirm'
import type { Activity, Category } from '../types'

type Props = {
  /** Rascunho da lista de categorias (salvo ao sair da tela "Categorias" do popover da atividade). */
  draft: Category[]
  setDraft: Dispatch<SetStateAction<Category[]>>
  /** Categorias novas (ainda não salvas): o campo recebe o foco ao aparecer (com o cursor no fim). */
  isNew: (category: Category) => boolean
  activities: Activity[]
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
 * Tela "Categorias" do popover da atividade: editar nome e cor, excluir e reordenar as categorias
 * (arrastando pela alça ⋮⋮ ou com ↑/↓ na alça). A reordenação é animada com o `Reorder` do Motion.
 * Trabalha sobre um rascunho, salvo ao sair da tela.
 */
export function CategoriesEditor({ draft, setDraft, isNew, activities }: Props) {
  const usage = (categoryId: string) => activities.filter((a) => a.categoryId === categoryId).length
  const update = (id: string, patch: Partial<Category>) =>
    setDraft((list) => list.map((c) => (c.id === id ? { ...c, ...patch } : c)))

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
    ) {
      return
    }
    setDraft((list) => list.filter((c) => c.id !== category.id))
  }

  return (
    <>
      {draft.length === 0 && (
        <p className="py-6 text-center text-sm text-(--theme-text-500)">Nenhuma categoria. Digite um nome abaixo para adicionar.</p>
      )}
      <Reorder.Group axis="y" values={draft} onReorder={setDraft} className="space-y-2">
        {draft.map((c) => (
          <CategoryRow
            key={c.id}
            category={c}
            isNew={isNew(c)}
            onChange={(patch) => update(c.id, patch)}
            onRemove={() => remove(c)}
            onMove={(step) => setDraft((list) => moveBy(list, c.id, step))}
          />
        ))}
      </Reorder.Group>
    </>
  )
}

/** Uma linha da lista: só a alça ⋮⋮ inicia o arraste (o resto da linha continua clicável e editável). */
function CategoryRow({
  category: c,
  isNew,
  onChange,
  onRemove,
  onMove,
}: {
  category: Category
  isNew: boolean
  onChange: (patch: Partial<Category>) => void
  onRemove: () => void
  onMove: (step: -1 | 1) => void
}) {
  const controls = useDragControls()
  const [dragging, setDragging] = useState(false)
  const blank = c.name.trim() === ''
  // Categoria nova em branco: o foco vem para cá, com o cursor depois do texto. Já com nome (criada pelo campo do
  // rodapé): só rola até ela, e o foco fica no campo para adicionar outra.
  const inputRef = useRef<HTMLInputElement>(null)
  useLayoutEffect(() => {
    const input = inputRef.current
    if (!isNew || !input) return
    if (!blank) {
      input.scrollIntoView({ block: 'nearest' })
      return
    }
    input.focus()
    input.setSelectionRange(input.value.length, input.value.length)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** Teclado: ↑/↓ na alça move a categoria uma posição (a mudança de lugar também é animada). */
  const onHandleKey = (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
    e.preventDefault()
    const handle = e.currentTarget
    onMove(e.key === 'ArrowUp' ? -1 : 1)
    requestAnimationFrame(() => handle.focus())
  }

  return (
    <Reorder.Item
      value={c}
      dragListener={false}
      dragControls={controls}
      onDragStart={() => setDragging(true)}
      onDragEnd={() => setDragging(false)}
      // Durante o arraste a linha "levanta": sombra e um leve aumento.
      whileDrag={{ scale: 1.02, boxShadow: '0 10px 25px -5px rgb(15 23 42 / 0.15)' }}
      transition={{ type: 'spring', stiffness: 600, damping: 40 }}
      className={cn('relative -mx-1 rounded-lg bg-white px-1 py-0.5', dragging && 'z-10 ring-1 ring-slate-200')}
    >
      <div className="flex items-center gap-2">
        <TooltipButton
          content="Arraste para reordenar"
          side="top"
          onPointerDown={(e) => {
            if (e.button !== 0) return
            e.preventDefault()
            controls.start(e)
          }}
          onKeyDown={onHandleKey}
          className={cn(
            // Estreita e puxada para a esquerda: o ícone fica alinhado ao 🏷 do campo Categoria do formulário.
            'btn-icon -ml-1.5 w-7 shrink-0 touch-none rounded-md text-(--theme-text-400)',
            dragging ? 'cursor-grabbing' : 'cursor-grab',
          )}
          aria-label={`Reordenar ${c.name} (use as setas para cima e para baixo)`}
        >
          <GripVertical size={16} />
        </TooltipButton>
        <ColorPalettePicker
          colors={CATEGORY_COLORS}
          value={c.color}
          onChange={(color) => color && onChange({ color })}
          heading="Cor da categoria"
          label={`Cor de ${c.name}`}
          triggerClassName="size-9 shrink-0 cursor-pointer rounded-lg ring-1 ring-black/10 outline-none focus-visible:ring-2 focus-visible:ring-slate-500 aria-expanded:ring-2 aria-expanded:ring-slate-900 aria-expanded:ring-offset-1"
          trigger={<span className="block size-full rounded-lg" style={{ backgroundColor: c.color }} aria-hidden />}
        />
        <input
          className="input flex-1"
          value={c.name}
          maxLength={60}
          onChange={(e) => onChange({ name: e.target.value })}
          ref={inputRef}
          placeholder="Nome da categoria"
          aria-label="Nome da categoria"
          aria-invalid={blank && !isNew}
        />
        <TooltipButton
          onClick={onRemove}
          content="Excluir categoria"
          side="top"
          // Mesmo tamanho do ✎ do campo Categoria (alinhados à direita).
          className="btn-icon size-8 shrink-0 text-(--theme-text-400) hover:text-red-600"
          aria-label={`Excluir ${c.name}`}
        >
          <Trash2 size={16} />
        </TooltipButton>
      </div>
    </Reorder.Item>
  )
}
