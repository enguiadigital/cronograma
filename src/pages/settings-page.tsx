import type { ReactNode } from 'react'
import { cn } from '../lib/misc'
import type { Activity, Category } from '../types'
import { CategoriesSection } from '../components/settings-panels'
import { PageHeader } from '../components/page-header'

type Props = {
  categories: Category[]
  /** Todas as atividades (para avisar ao excluir uma categoria em uso). */
  activities: Activity[]
  /** Nova lista de categorias (cada mudança já vale: um passo de desfazer). */
  onChangeCategories: (categories: Category[]) => void
  /** Depois de excluir uma categoria (ex.: o aviso). */
  onCategoryRemoved?: (category: Category) => void
  /** Celular: o card rola inteiro (a seção sem rolagem própria); desktop: a seção rola por dentro do card. */
  mobile: boolean
  /** Logo do app, à esquerda do título (celular). */
  headerStart?: ReactNode
  /** À direita do título (celular: a conta, que no desktop fica no fim da barra lateral). */
  headerEnd?: ReactNode
}

const shadow = 'shadow-[0_1px_3px_0_rgb(15_23_42/0.06),0_1px_2px_-1px_rgb(15_23_42/0.04)]'

/**
 * Página "Configurações" (`/settings`): só as **Categorias** — "Nova categoria" e a lista para renomear, trocar a cor,
 * reordenar e excluir, salvas na hora (cada mudança é um passo de desfazer). A conta e o tema ficam no menu da conta (AccountMenu).
 */
export function SettingsPage({
  categories,
  activities,
  onChangeCategories,
  onCategoryRemoved,
  mobile,
  headerStart,
  headerEnd,
}: Props) {
  const categoriesSection = (
    <CategoriesSection
      categories={categories}
      activities={activities}
      onChange={onChangeCategories}
      onRemoved={onCategoryRemoved}
      page={mobile}
    />
  )

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-(--theme-bg) print:hidden">
      <PageHeader title="Configurações" start={headerStart} end={headerEnd} />
      {mobile ? (
        // Como nas outras telas: o card branco ocupa a tela toda embaixo do header e rola por dentro.
        <main
          className={cn('theme-neutral min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-xl bg-white', shadow)}
        >
          {categoriesSection}
        </main>
      ) : (
        // O card ocupa a altura toda, como o da agenda e o da grade; a lista rola por dentro.
        <main className={cn('theme-neutral flex min-h-0 flex-1 overflow-hidden rounded-xl bg-white', shadow)}>
          {/* (no máximo a largura do antigo modal, para as linhas não ficarem compridas demais) */}
          <div className="flex min-h-0 max-w-3xl min-w-0 flex-1 flex-col">{categoriesSection}</div>
        </main>
      )}
    </div>
  )
}
