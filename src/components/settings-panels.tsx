import { Plus } from 'lucide-react'
import { useState } from 'react'
import { cn } from '../lib/misc'
import type { Activity, Category } from '../types'
import { CategoriesEditor } from './categories-editor'

/** Título da seção (no celular, com menos espaço nos lados). */
function SectionHeader({ title, description, page }: { title: string; description?: string; page?: boolean }) {
  return (
    <div className={cn('flex shrink-0 items-center gap-3', page ? 'px-4 pt-4 pb-3' : 'px-6 pt-5 pb-4')}>
      <div className="min-w-0 flex-1">
        <h3 className="text-base font-semibold text-(--theme-text-900)">{title}</h3>
        {description && <p className="mt-0.5 text-sm text-(--theme-text-500)">{description}</p>}
      </div>
    </div>
  )
}

/**
 * Categorias, salvas a cada mudança (sem rascunho nem Salvar/Cancelar; o Ctrl+Z desfaz): a lista e, embaixo dela, o botão
 * "Nova categoria" (abre uma linha nova no fim da lista). `page`: no celular (sem rolagem própria; quem rola
 * é o card); no desktop, a lista rola por dentro.
 */
export function CategoriesSection({
  categories,
  activities,
  onChange,
  onRemoved,
  page,
}: {
  categories: Category[]
  activities: Activity[]
  /** Nova lista (cada mudança, um passo de desfazer). */
  onChange: (categories: Category[]) => void
  /** Depois de excluir uma (ex.: o aviso). */
  onRemoved?: (category: Category) => void
  page?: boolean
}) {
  /** A linha nova aberta pelo "Nova categoria" (um número novo a cada uma; null: fechada). */
  const [creating, setCreating] = useState<number | null>(null)
  return (
    <>
      <SectionHeader
        title="Categorias"
        description="São os tipos de atividade. Habilite os que podem receber agendamentos."
        page={page}
      />
      <div className={page ? 'px-4 pb-4' : 'min-h-0 flex-1 overflow-y-auto px-6 pb-6'}>
        <CategoriesEditor
          categories={categories}
          onChange={onChange}
          activities={activities}
          onRemoved={onRemoved}
          creating={creating}
          onCreatingChange={setCreating}
        />
        {/* Embaixo da lista (e da linha nova, se aberta): abre uma linha nova no fim. O espaço em cima é o mesmo do
            cabeçalho até a lista (pb-3/pb-4 do SectionHeader). */}
        <button
          type="button"
          onClick={() => setCreating((n) => (n ?? 0) + 1)}
          className={cn('btn btn-secondary btn-sm', page ? 'mt-3' : 'mt-4')}
        >
          <Plus size={16} /> Nova categoria
        </button>
      </div>
    </>
  )
}
