import { useState } from 'react'
import type { ReactNode } from 'react'
import { cn } from '../lib/misc'
import type { Activity, Category } from '../types'
import { AccountSection, CategoriesSection } from '../components/settings-panels'
import { PageHeader } from '../components/page-header'
import { SETTINGS_SECTIONS } from '../components/settings-sections'
import type { SettingsSection } from '../components/settings-sections'

type Props = {
  /** Seção aberta (vem da URL: `/settings?section=`). */
  section: SettingsSection
  /** Trocar de seção (atualiza a URL). */
  onSectionChange: (section: SettingsSection) => void
  theme: string | undefined
  onThemeChange: (theme: string | undefined) => void
  categories: Category[]
  /** Todas as atividades (para avisar ao excluir uma categoria em uso). */
  activities: Activity[]
  /** Salva as categorias (só é chamado se algo mudou). */
  onSaveCategories: (categories: Category[]) => void
  /** Depois de salvar ou cancelar as categorias (ex.: voltar para a tela que abriu as configurações). */
  onCategoriesDone?: () => void
  /** Celular: abas no topo e a página rola inteira; desktop: card com as seções numa barra à esquerda. */
  mobile: boolean
  /** Logo do app, à esquerda do título (celular). */
  headerStart?: ReactNode
}

const shadow = 'shadow-[0_1px_3px_0_rgb(15_23_42/0.06),0_1px_2px_-1px_rgb(15_23_42/0.04)]'

/**
 * Página "Configurações" (`/settings`; a seção na URL, `?section=categories`), com duas seções:
 * - **Conta** (a primeira): a conta do Google (com o Firebase configurado) e o tema do app, aplicado na hora.
 * - **Categorias:** "Nova categoria" e a lista para renomear, trocar a cor, reordenar e excluir, num rascunho: "Salvar"
 *   e "Cancelar" aparecem com alguma mudança ("Salvar" aplica tudo de uma vez, num passo de desfazer).
 *
 * No desktop, um card na altura toda com as seções numa barra à esquerda; no celular, abas no topo.
 */
export function SettingsPage({
  section,
  onSectionChange,
  theme,
  onThemeChange,
  categories,
  activities,
  onSaveCategories,
  onCategoriesDone,
  mobile,
  headerStart,
}: Props) {
  /** Salvar ou cancelar recomeça o rascunho das categorias (a seção é montada de novo). */
  const [draftKey, setDraftKey] = useState(0)
  const resetDraft = () => {
    setDraftKey((k) => k + 1)
    onCategoriesDone?.()
  }

  const nav = (
    <nav
      aria-label="Seções das configurações"
      className={
        mobile
          ? 'flex gap-1 rounded-xl bg-slate-900/5 p-1'
          : 'flex w-52 shrink-0 flex-col gap-1 border-r border-(--theme-border) px-3 py-4'
      }
    >
      {SETTINGS_SECTIONS.map((s) => (
        <button
          key={s.id}
          type="button"
          onClick={() => onSectionChange(s.id)}
          aria-current={section === s.id ? 'page' : undefined}
          className={cn(
            'flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-(--theme-accent)',
            mobile && 'flex-1 justify-center',
            // Aberta: no celular, a aba branca (com sombra) sobre o fundo cinza; no desktop, sem fundo na barra, um cinza claro.
            section === s.id
              ? cn('text-(--theme-text-900)', mobile ? cn('bg-white', shadow) : 'bg-slate-900/5')
              : cn(
                  'text-(--theme-text-600)',
                  mobile ? 'active:bg-white/60' : 'hover:bg-slate-900/5 hover:text-(--theme-text-900)',
                ),
          )}
        >
          <span className={section === s.id ? 'text-(--theme-icon)' : undefined}>{s.icon}</span>
          {s.label}
        </button>
      ))}
    </nav>
  )

  // As seções ficam montadas (só a ativa aparece): trocar de seção não perde o rascunho das categorias.
  const account = <AccountSection theme={theme} onThemeChange={onThemeChange} page={mobile} />
  const categoriesSection = (
    <CategoriesSection
      key={draftKey}
      categories={categories}
      activities={activities}
      onSave={(next) => {
        onSaveCategories(next)
        resetDraft()
      }}
      onCancel={resetDraft}
      page={mobile}
    />
  )

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-(--theme-bg) print:hidden">
      <PageHeader title="Configurações" start={headerStart} />
      {mobile ? (
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <main className="flex flex-col gap-3 px-3 pb-6">
            {nav}
            <div
              className={cn(
                'theme-neutral overflow-hidden rounded-xl bg-white',
                shadow,
                section !== 'account' && 'hidden',
              )}
            >
              {account}
            </div>
            {/* (sem overflow-hidden: o rodapé com Salvar fica preso embaixo da tela enquanto a página rola) */}
            <div className={cn('theme-neutral rounded-xl bg-white', shadow, section !== 'categories' && 'hidden')}>
              {categoriesSection}
            </div>
          </main>
        </div>
      ) : (
        // O card ocupa a altura toda, como o da agenda e o da grade; cada seção rola por dentro.
        <main className={cn('theme-neutral flex min-h-0 flex-1 overflow-hidden rounded-xl bg-white', shadow)}>
          {nav}
          {/* (a seção com no máximo a largura do antigo modal, para as linhas não ficarem compridas demais) */}
          <div className={cn('flex min-h-0 max-w-3xl min-w-0 flex-1 flex-col', section !== 'account' && 'hidden')}>
            {account}
          </div>
          <div className={cn('flex min-h-0 max-w-3xl min-w-0 flex-1 flex-col', section !== 'categories' && 'hidden')}>
            {categoriesSection}
          </div>
        </main>
      )}
    </div>
  )
}
