import { CalendarCheck, CalendarX, Plus, Trash2 } from 'lucide-react'
import { Reorder, useDragControls } from 'motion/react'
import { useLayoutEffect, useRef, useState } from 'react'
import type { Dispatch, KeyboardEvent as ReactKeyboardEvent, SetStateAction } from 'react'
import { cn } from '../lib/misc'
import { CATEGORY_COLORS } from '../lib/palette'
import { ColorPalettePicker } from './color-palette-picker'
import { TooltipButton } from './tooltip'
import { useConfirm } from '../hooks/use-confirm'
import type { Activity, Category } from '../types'

type Props = {
  /** Rascunho da lista de categorias (salvo pelo "Salvar" do modal). */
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
 * Lista do modal "Gerenciar categorias": editar nome e cor, ligar ou desligar "aceita agendamentos", excluir e
 * reordenar as categorias (arrastando pelo quadrado da cor ou com ↑/↓ nele). A reordenação é animada com o `Reorder` do Motion.
 * Trabalha sobre um rascunho, salvo pelo modal.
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
        <p className="py-6 text-center text-sm text-(--theme-text-500)">
          Nenhuma categoria. Digite um nome acima para adicionar.
        </p>
      )}
      <Reorder.Group axis="y" values={draft} onReorder={setDraft} className="space-y-3">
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

/** Uma linha da lista: só o quadrado da cor inicia o arraste (o resto da linha continua clicável e editável). */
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
  /** Arraste pelo quadrado da cor acabou de acontecer: o clique ao soltar não abre a paleta. */
  const justDraggedRef = useRef(false)
  const blank = c.name.trim() === ''
  const bookable = c.bookable !== false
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

  /** Teclado: ↑/↓ no quadrado da cor move a categoria uma posição (a mudança de lugar também é animada). */
  const onHandleKey = (e: ReactKeyboardEvent<HTMLElement>) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
    e.preventDefault()
    const handle = e.target as HTMLElement
    onMove(e.key === 'ArrowUp' ? -1 : 1)
    requestAnimationFrame(() => handle.focus())
  }

  return (
    <Reorder.Item
      value={c}
      dragListener={false}
      dragControls={controls}
      onDragStart={() => {
        justDraggedRef.current = true
        setDragging(true)
      }}
      onDragEnd={() => setDragging(false)}
      // Durante o arraste a linha "levanta": sombra e um leve aumento.
      whileDrag={{ scale: 1.02, boxShadow: '0 10px 25px -5px rgb(15 23 42 / 0.15)' }}
      transition={{ type: 'spring', stiffness: 600, damping: 40 }}
      className={cn('relative -mx-1 rounded-lg bg-white px-1 py-0.5', dragging && 'z-10 ring-1 ring-slate-200')}
    >
      <div className="flex items-center gap-2">
        {/*
          Quadrado da cor: clique abre a paleta; clicar e arrastar reordena a linha (↑/↓ com ele em foco também).
          O clique que vem junto ao soltar um arraste não abre a paleta.
        */}
        <span
          className={cn('flex shrink-0 touch-none', dragging ? 'cursor-grabbing' : 'cursor-grab')}
          // (eventos da paleta, que fica num portal, também passam por aqui pelo React: só valem os do quadrado)
          onPointerDown={(e) => {
            if (e.button !== 0 || !e.currentTarget.contains(e.target as Node)) return
            justDraggedRef.current = false
            controls.start(e)
          }}
          onClickCapture={(e) => {
            if (!justDraggedRef.current) return
            justDraggedRef.current = false
            e.stopPropagation()
            e.preventDefault()
          }}
          onKeyDown={(e) => e.currentTarget.contains(e.target as Node) && onHandleKey(e)}
        >
          <ColorPalettePicker
            colors={CATEGORY_COLORS}
            value={c.color}
            onChange={(color) => color && onChange({ color })}
            heading="Cor da categoria"
            label={`Cor de ${c.name} (arraste para reordenar)`}
            triggerClassName="size-9 shrink-0 cursor-[inherit] rounded-full ring-1 ring-black/10 outline-none focus-visible:ring-2 focus-visible:ring-slate-500 aria-expanded:ring-2 aria-expanded:ring-slate-900 aria-expanded:ring-offset-1"
            trigger={<span className="block size-full rounded-full" style={{ backgroundColor: c.color }} aria-hidden />}
          />
        </span>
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
        {/* Aceita agendamentos (padrão: sim): as atividades dela aparecem como horários livres na agenda. */}
        <TooltipButton
          onClick={() => onChange({ bookable: !bookable })}
          content={bookable ? 'Aceita agendamentos' : 'Não aceita agendamentos'}
          side="top"
          aria-pressed={bookable}
          aria-label={`${c.name} aceita agendamentos`}
          className={cn(
            'btn-icon shrink-0',
            bookable ? 'text-(--theme-accent)' : 'text-(--theme-text-400) hover:text-(--theme-text-700)',
          )}
        >
          {bookable ? <CalendarCheck size={16} /> : <CalendarX size={16} />}
        </TooltipButton>
        <TooltipButton
          onClick={onRemove}
          content="Excluir categoria"
          side="top"
          // 36px, como o quadrado da cor e o campo.
          className="btn-icon shrink-0 text-(--theme-text-400) hover:text-red-600"
          aria-label={`Excluir ${c.name}`}
        >
          <Trash2 size={16} />
        </TooltipButton>
      </div>
    </Reorder.Item>
  )
}

/**
 * Campo "Nova categoria": uma caixa preenchida (diferente das linhas sublinhadas das categorias já criadas, para ler
 * como "adicionar"), com a bolinha da cor (abre a paleta; começa na cor sugerida), o nome e o botão +. Com o foco, a
 * caixa fica branca com o contorno na cor de destaque. Fica fixa no topo enquanto a lista rola (modal "Gerenciar
 * categorias").
 */
export function NewCategoryField({
  value,
  onChange,
  color,
  onColorChange,
  onSubmit,
}: {
  value: string
  onChange: (value: string) => void
  color: string
  onColorChange: (color: string) => void
  onSubmit: () => void
}) {
  return (
    <div className="sticky top-0 z-10 -mx-1 bg-white px-1 pb-3">
      <div className="flex items-center gap-2 rounded-xl bg-slate-100 p-1.5 pl-2 ring-1 ring-transparent transition focus-within:bg-white focus-within:ring-(--theme-accent)">
        <ColorPalettePicker
          colors={CATEGORY_COLORS}
          value={color}
          onChange={(next) => next && onColorChange(next)}
          heading="Cor da categoria"
          label="Cor da nova categoria"
          triggerClassName="size-7 shrink-0 cursor-pointer rounded-full ring-1 ring-black/10 outline-none focus-visible:ring-2 focus-visible:ring-slate-500 aria-expanded:ring-2 aria-expanded:ring-slate-900 aria-expanded:ring-offset-1"
          trigger={<span className="block size-full rounded-full" style={{ backgroundColor: color }} aria-hidden />}
        />
        <input
          className="h-8 min-w-0 flex-1 bg-transparent text-sm text-(--theme-text-900) outline-none placeholder:text-(--theme-text-500)"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return
            e.preventDefault()
            onSubmit()
          }}
          autoFocus
          data-autofocus
          maxLength={60}
          placeholder="Nova categoria"
          aria-label="Nome da nova categoria"
        />
        {/* Botão principal redondo só com o + */}
        <TooltipButton
          onClick={onSubmit}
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
}
