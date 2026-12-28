import { Tag, Tags, TextAlignStart } from 'lucide-react'
import { useLayoutEffect, useState } from 'react'
import { fitTextarea } from '../lib/misc'
import type { Activity, Category } from '../types'
import { AnchoredPopover } from './anchored-popover'
import { Select } from './select'
import { TooltipButton } from './tooltip'

/** O que muda em todas as selecionadas (campo ausente = cada uma mantém o seu). */
export type BulkEditChanges = { categoryId?: string; description?: string }

type Props = {
  /** Aberto (false = animando o fechamento; ao terminar, `onClosed`). */
  open?: boolean
  onClosed?: () => void
  /** As atividades selecionadas. */
  activities: Activity[]
  categories: Category[]
  onSave: (changes: BulkEditChanges) => void
  onClose: () => void
  /** Elemento da grade ao qual o popover se ancora (a atividade clicada com o botão direito). */
  getAnchor: () => Element | null
  /** Abre o modal "Gerenciar categorias" (o popover continua aberto embaixo dele). */
  onManageCategories: () => void
  /** Cria na hora uma categoria (que depois chega em `selectCategoryId`). */
  onCreateCategory: (name: string) => void
  /** Categoria recém-criada a ser escolhida automaticamente. */
  selectCategoryId?: string
}

/** O valor que todas têm em comum, ou `undefined` se forem diferentes. */
function common<T>(values: T[]): T | undefined {
  return values.every((v) => v === values[0]) ? values[0] : undefined
}

/**
 * "Editar" com várias atividades selecionadas (menu do botão direito): muda de uma vez a categoria e/ou a descrição de
 * todas. O que elas têm em comum já vem preenchido; o que é diferente começa vazio ("Várias…") e, se ficar assim,
 * cada uma mantém o seu. Dia e horário continuam individuais. No celular aparece como drawer.
 */
export function BulkEditPopover({
  open = true,
  onClosed,
  activities,
  categories,
  onSave,
  onClose,
  getAnchor,
  onManageCategories,
  onCreateCategory,
  selectCategoryId,
}: Props) {
  const [initialCategory] = useState(() => common(activities.map((a) => a.categoryId)) ?? '')
  const [initialDescription] = useState(() => common(activities.map((a) => a.description ?? '')))
  const [categoryId, setCategoryId] = useState(initialCategory)
  /** Descrição digitada; `null` = não mexeu (com descrições diferentes, cada uma mantém a sua). */
  const [description, setDescription] = useState<string | null>(null)
  const shownDescription = description ?? initialDescription ?? ''

  // Categoria criada pela busca: passa a ser a escolhida (ajuste de estado durante a renderização).
  const [lastSelect, setLastSelect] = useState(selectCategoryId)
  if (selectCategoryId !== lastSelect) {
    setLastSelect(selectCategoryId)
    if (selectCategoryId) setCategoryId(selectCategoryId)
  }

  const validCategory = categories.some((c) => c.id === categoryId) ? categoryId : ''
  const changes: BulkEditChanges = {
    ...(validCategory && validCategory !== initialCategory ? { categoryId: validCategory } : {}),
    ...(description !== null && description.trim() !== (initialDescription ?? '').trim()
      ? { description: description.trim() }
      : {}),
  }
  const changed = Object.keys(changes).length > 0
  const submit = () => {
    if (changed) onSave(changes)
  }

  // A descrição começa com uma linha e cresce com o texto.
  const [descEl, setDescEl] = useState<HTMLTextAreaElement | null>(null)
  useLayoutEffect(() => {
    if (descEl) fitTextarea(descEl)
  }, [descEl, shownDescription])

  const count = activities.length
  return (
    <AnchoredPopover
      open={open}
      onClosed={onClosed}
      label={`Editar ${count} atividades`}
      onClose={onClose}
      getAnchor={getAnchor}
      actions={
        <TooltipButton
          onClick={onManageCategories}
          content="Gerenciar categorias"
          side="bottom"
          className="btn-icon"
          aria-label="Gerenciar categorias"
        >
          <Tags size={16} />
        </TooltipButton>
      }
      footer={
        <div className="flex w-full flex-wrap items-center gap-2">
          <p className="min-w-0 flex-1 text-sm text-(--theme-text-500)">Dia e horário não mudam.</p>
          <button type="button" onClick={onClose} className="btn btn-secondary btn-sm">
            Cancelar
          </button>
          <button type="submit" form="bulk-edit-form" disabled={!changed} className="btn btn-primary btn-sm">
            Salvar
          </button>
        </div>
      }
    >
      <form
        id="bulk-edit-form"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
        className="space-y-5"
      >
        <Select
          id="bulk-category"
          label="Categoria"
          labelClassName="sr-only"
          icon={<Tag size={16} />}
          placeholder={initialCategory ? 'Categoria' : 'Várias categorias (mantém)'}
          value={validCategory}
          options={categories.map((c) => ({ value: c.id, label: c.name, color: c.color }))}
          onChange={setCategoryId}
          searchPlaceholder="Buscar ou adicionar categoria…"
          onCreate={(name) => onCreateCategory(name)}
          createLabel={(name) => `Criar categoria “${name}”`}
        />
        <div className="relative">
          <TextAlignStart
            aria-hidden
            size={16}
            className="pointer-events-none absolute top-4.5 left-0.5 -translate-y-1/2 text-(--theme-text-400)"
          />
          {/* Enter quebra a linha, Ctrl/⌘+Enter salva. */}
          <textarea
            ref={setDescEl}
            rows={1}
            className="input block resize-none overflow-hidden py-2! pl-7!"
            aria-label="Descrição"
            placeholder={initialDescription === undefined ? 'Várias descrições (mantém)' : 'Descrição (opcional)'}
            value={shownDescription}
            maxLength={120}
            onChange={(e) => setDescription(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                e.preventDefault()
                submit()
              }
            }}
          />
        </div>
      </form>
    </AnchoredPopover>
  )
}
