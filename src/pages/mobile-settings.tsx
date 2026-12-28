import { useState } from 'react'
import type { ReactNode } from 'react'
import { cn } from '../lib/misc'
import type { Activity, Category } from '../types'
import { AccountSection, CategoriesSection } from '../components/settings-dialog'
import { PageHeader } from '../components/page-header'
import { SETTINGS_SECTIONS } from '../components/settings-sections'
import type { SettingsSection } from '../components/settings-sections'

type Props = {
  theme: string | undefined
  onThemeChange: (theme: string | undefined) => void
  categories: Category[]
  /** Todas as atividades (para avisar ao excluir uma categoria em uso). */
  activities: Activity[]
  /** Salva as categorias (só é chamado se algo mudou). */
  onSaveCategories: (categories: Category[]) => void
  /** Logo do app, à esquerda do título. */
  headerStart: ReactNode
}

const cardClass =
  'theme-neutral rounded-xl bg-white shadow-[0_1px_3px_0_rgb(15_23_42/0.06),0_1px_2px_-1px_rgb(15_23_42/0.04)]'

/**
 * Aba "Configurações" no celular (no lugar do modal do desktop): uma página com as mesmas seções, trocadas por abas
 * no topo — **Conta** (a conta e o tema, que aplica na hora) e **Categorias** (rascunho: "Salvar" e "Cancelar" aparecem com alguma mudança).
 */
export function MobileSettings({ theme, onThemeChange, categories, activities, onSaveCategories, headerStart }: Props) {
  const [section, setSection] = useState<SettingsSection>('account')
  /** Salvar ou cancelar recomeça o rascunho das categorias (a seção é montada de novo). */
  const [draftKey, setDraftKey] = useState(0)
  const resetDraft = () => setDraftKey((k) => k + 1)

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-(--theme-bg) print:hidden">
      <PageHeader title="Configurações" start={headerStart} />
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <main className="flex flex-col gap-3 px-3 pb-6">
          <nav aria-label="Seções das configurações" className="flex gap-1 rounded-xl bg-slate-900/5 p-1">
            {SETTINGS_SECTIONS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSection(s.id)}
                aria-current={section === s.id ? 'page' : undefined}
                className={cn(
                  'flex flex-1 items-center justify-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-(--theme-accent)',
                  section === s.id
                    ? 'bg-white text-(--theme-text-900) shadow-[0_1px_3px_0_rgb(15_23_42/0.06),0_1px_2px_-1px_rgb(15_23_42/0.04)]'
                    : 'text-(--theme-text-600) active:bg-white/60',
                )}
              >
                <span className={section === s.id ? 'text-(--theme-icon)' : undefined}>{s.icon}</span>
                {s.label}
              </button>
            ))}
          </nav>
          {/* As seções ficam montadas (só a ativa aparece): trocar de aba não perde o rascunho das categorias. */}
          <div className={cn(cardClass, 'overflow-hidden', section !== 'account' && 'hidden')}>
            <AccountSection theme={theme} onThemeChange={onThemeChange} page />
          </div>
          {/* (sem overflow-hidden: o rodapé com Salvar fica preso embaixo da tela enquanto a página rola) */}
          <div className={cn(cardClass, section !== 'categories' && 'hidden')}>
            <CategoriesSection
              key={draftKey}
              categories={categories}
              activities={activities}
              onSave={(next) => {
                onSaveCategories(next)
                resetDraft()
              }}
              onCancel={resetDraft}
              page
            />
          </div>
        </main>
      </div>
    </div>
  )
}
