import { Check, LogIn, LogOut } from 'lucide-react'
import { useState } from 'react'
import { firebaseEnabled } from '../data/firebase'
import { signInWithGoogle, signOutOfGoogle, useAuth } from '../hooks/use-auth'
import { cn } from '../lib/misc'
import { THEME_COLORS, nextCategoryColor, tailwindShade } from '../lib/palette'
import { addBlankCategory, categoriesToSave } from '../lib/settings-draft'
import type { Activity, Category } from '../types'
import { CategoriesEditor, NewCategoryField } from './categories-editor'
import { Modal } from './modal'
import { SETTINGS_SECTIONS } from './settings-sections'
import type { SettingsSection } from './settings-sections'

export type { SettingsSection }

type Props = {
  /** Aberto (false = animando a saída; ao terminar, `onClosed`). */
  open?: boolean
  onClosed?: () => void
  /** Seção aberta (vem da URL, `?settings=`). */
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
  onClose: () => void
}

/**
 * Modal "Configurações" (engrenagem da barra lateral; também pelo botão de etiquetas do popover da atividade — no
 * celular, a aba "Configurações" do rodapé é uma página, ver MobileSettings), com uma barra lateral para trocar de seção (no celular, abas no topo):
 * - **Categorias:** "Nova categoria" e a lista para renomear, trocar a cor, reordenar e excluir, num rascunho:
 *   "Salvar" aplica tudo de uma vez (um passo de desfazer); "Cancelar", Esc ou fechar descartam.
 * - **Conta** (a primeira): a conta do Google (com o Firebase configurado: foto, nome, e-mail e "Sair da conta") e o tema
 *   do app, aplicado na hora.
 */
export function SettingsDialog({
  open = true,
  onClosed,
  section,
  onSectionChange,
  theme,
  onThemeChange,
  categories,
  activities,
  onSaveCategories,
  onClose,
}: Props) {
  return (
    <Modal
      open={open}
      onClosed={onClosed}
      title="Configurações"
      onClose={onClose}
      size="lg"
      fixedHeight
      hideHeader
      bodyClassName="flex min-h-0 flex-1 flex-col sm:flex-row"
    >
      {/* Barra lateral (no celular, abas no topo). */}
      <nav
        aria-label="Seções das configurações"
        className="flex shrink-0 gap-1 border-b border-(--theme-border) px-4 pb-3 sm:w-52 sm:flex-col sm:border-r sm:border-b-0 sm:bg-slate-50 sm:px-3 sm:py-4"
      >
        <p className="hidden px-2.5 pb-3 text-base font-semibold text-(--theme-text-900) sm:block">Configurações</p>
        {SETTINGS_SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => onSectionChange(s.id)}
            aria-current={section === s.id ? 'page' : undefined}
            className={cn(
              'flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-(--theme-accent)',
              section === s.id
                ? 'bg-slate-900/5 text-(--theme-text-900) sm:bg-white sm:shadow-[0_1px_3px_0_rgb(15_23_42/0.06),0_1px_2px_-1px_rgb(15_23_42/0.04)]'
                : 'text-(--theme-text-600) hover:bg-slate-900/5 hover:text-(--theme-text-900)',
            )}
          >
            <span className={section === s.id ? 'text-(--theme-icon)' : undefined}>{s.icon}</span>
            {s.label}
          </button>
        ))}
      </nav>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {/* As seções ficam montadas (só a ativa aparece): trocar de seção não perde o rascunho das categorias. */}
        <div className={section === 'account' ? 'contents' : 'hidden'}>
          <AccountSection theme={theme} onThemeChange={onThemeChange} />
        </div>
        <div className={section === 'categories' ? 'contents' : 'hidden'}>
          <CategoriesSection
            categories={categories}
            activities={activities}
            onSave={(next) => {
              onSaveCategories(next)
              onClose()
            }}
            onCancel={onClose}
          />
        </div>
      </div>
    </Modal>
  )
}

/** Título da seção, à esquerda do × do modal (que flutua no canto). Na página (celular), sem o espaço do ×. */
function SectionHeader({ title, description, page }: { title: string; description?: string; page?: boolean }) {
  return (
    <div className={cn('shrink-0', page ? 'px-4 pt-4 pb-3' : 'px-6 pt-5 pr-14 pb-4')}>
      <h3 className="text-base font-semibold text-(--theme-text-900)">{title}</h3>
      {description && <p className="mt-0.5 text-sm text-(--theme-text-500)">{description}</p>}
    </div>
  )
}

/** Temas: "Padrão" e as famílias de cor do Tailwind (bolinha no tom 700, ✓ no atual). Aplica na hora. */
function ThemeOptions({
  value,
  onChange,
}: {
  value: string | undefined
  onChange: (theme: string | undefined) => void
}) {
  const themes = [{ key: undefined, name: 'Padrão' }, ...THEME_COLORS]
  return (
    <ul aria-label="Tema" className="grid grid-cols-2 gap-2 pt-0.5 sm:grid-cols-3">
      {themes.map((t) => {
        const selected = value === t.key
        return (
          <li key={t.name}>
            <button
              type="button"
              onClick={() => onChange(t.key)}
              aria-pressed={selected}
              className={cn(
                'flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm outline-none ring-1 transition focus-visible:ring-2 focus-visible:ring-(--theme-accent)',
                selected
                  ? 'font-medium text-(--theme-text-900) ring-2 ring-slate-900'
                  : 'text-(--theme-text-700) ring-slate-200 hover:bg-slate-50',
              )}
            >
              <span
                aria-hidden
                className="size-5 shrink-0 rounded-full"
                style={{ backgroundColor: t.key ? tailwindShade(t.key, 700) : 'var(--color-slate-900)' }}
              />
              <span className="min-w-0 flex-1 truncate">{t.name}</span>
              {selected && <Check size={15} className="shrink-0" />}
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/**
 * Categorias num rascunho, com "Salvar" e "Cancelar" no rodapé da seção.
 * `page`: na página do celular — sem rolagem própria, e o rodapé (fixo embaixo da tela) só aparece com alguma mudança.
 */
export function CategoriesSection({
  categories,
  activities,
  onSave,
  onCancel,
  page,
}: {
  categories: Category[]
  activities: Activity[]
  onSave: (categories: Category[]) => void
  onCancel: () => void
  page?: boolean
}) {
  const [draft, setDraft] = useState<Category[]>(() => categories.map((c) => ({ ...c })))
  const [savedIds] = useState<ReadonlySet<string>>(() => new Set(categories.map((c) => c.id)))
  const isNew = (c: Category) => !savedIds.has(c.id)
  /** Nome e cor do campo "Nova categoria" (sem cor escolhida, a próxima livre da paleta). */
  const [newName, setNewName] = useState('')
  const [newColor, setNewColor] = useState<string | undefined>()

  const add = () => {
    const name = newName.trim()
    if (!name) return
    setDraft((list) => addBlankCategory(list, name, newColor))
    setNewName('')
    setNewColor(undefined)
  }

  const next = categoriesToSave(draft, isNew, categories)
  const changed =
    next.length !== categories.length ||
    next.some(
      (c, i) =>
        c.id !== categories[i].id ||
        c.name !== categories[i].name ||
        c.color !== categories[i].color ||
        (c.bookable ?? true) !== (categories[i].bookable ?? true),
    )
  const save = () => (changed ? onSave(next) : onCancel())

  return (
    <>
      <SectionHeader title="Categorias" description="Os tipos de atividade, cada um com a sua cor." page={page} />
      <div className={page ? 'px-4 pb-4' : 'min-h-0 flex-1 overflow-y-auto px-6 pb-4'}>
        <NewCategoryField
          value={newName}
          onChange={setNewName}
          color={newColor ?? nextCategoryColor(draft)}
          onColorChange={setNewColor}
          onSubmit={add}
        />
        <CategoriesEditor draft={draft} setDraft={setDraft} isNew={isNew} activities={activities} />
      </div>
      {(!page || changed) && (
        <div
          className={cn(
            'flex shrink-0 items-center justify-end gap-2',
            page
              ? 'sticky bottom-0 rounded-b-xl border-t border-(--theme-border-soft) bg-white px-4 py-3'
              : 'px-6 py-3',
          )}
        >
          <button type="button" onClick={onCancel} className="btn btn-secondary">
            Cancelar
          </button>
          <button type="button" onClick={save} className="btn btn-primary">
            Salvar
          </button>
        </div>
      )}
    </>
  )
}

/**
 * Conta, a primeira seção: a conta do Google (com o Firebase configurado) e, embaixo, o tema do app.
 * - Conta: com login, o usuário (foto, nome e e-mail, sem card) e "Sair da conta"; sem login, o que muda ao entrar e "Entrar com o Google".
 * - Tema: "Padrão" e as cores do Tailwind, aplicado na hora.
 * `page`: na página do celular (sem rolagem própria; quem rola é a página).
 */
export function AccountSection({
  theme,
  onThemeChange,
  page,
}: {
  theme: string | undefined
  onThemeChange: (theme: string | undefined) => void
  page?: boolean
}) {
  const auth = useAuth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const run = (action: () => Promise<unknown>, failure: string) => {
    setBusy(true)
    setError(null)
    action()
      .catch((e) => {
        console.error(failure, e)
        setError(failure)
      })
      .finally(() => setBusy(false))
  }

  return (
    <>
      <SectionHeader
        title="Conta"
        description={firebaseEnabled ? 'A sua conta do Google e a cor do app.' : undefined}
        page={page}
      />
      <div className={page ? 'px-4 pb-4' : 'min-h-0 flex-1 overflow-y-auto px-6 pb-6'}>
        {!firebaseEnabled ? null : auth.status === 'signed-in' ? (
          // O usuário (foto, nome e e-mail), sem card, e "Sair da conta" à direita.
          <div className="flex items-center gap-3">
            {auth.user.photoURL ? (
              <img
                src={auth.user.photoURL}
                alt=""
                referrerPolicy="no-referrer"
                className="size-10 shrink-0 rounded-full bg-slate-100"
              />
            ) : (
              <span
                aria-hidden
                className="grid size-10 shrink-0 place-items-center rounded-full bg-slate-100 text-sm font-semibold text-(--theme-text-600)"
              >
                {(auth.user.name ?? auth.user.email ?? '?').slice(0, 1).toUpperCase()}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-(--theme-text-900)">
                {auth.user.name ?? 'Conta do Google'}
              </p>
              {auth.user.email && <p className="truncate text-sm text-(--theme-text-500)">{auth.user.email}</p>}
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => run(signOutOfGoogle, 'Não foi possível sair da conta.')}
              className="btn btn-secondary btn-sm shrink-0"
            >
              <LogOut size={14} /> Sair da conta
            </button>
          </div>
        ) : (
          <div>
            <ul className="space-y-1.5 text-sm text-(--theme-text-600)">
              <li>
                Profissionais, cronogramas, categorias e agendamentos ficam salvos na sua conta e abrem em qualquer
                dispositivo.
              </li>
              <li>Na primeira vez, o que já está neste navegador vai para a conta.</li>
            </ul>
            <button
              type="button"
              disabled={busy || auth.status !== 'signed-out'}
              onClick={() => run(signInWithGoogle, 'Não foi possível entrar. Tente de novo.')}
              className="btn btn-primary mt-4"
            >
              <LogIn size={16} /> Entrar com o Google
            </button>
          </div>
        )}
        {error && (
          <p role="alert" className="mt-3 text-sm text-red-600">
            {error}
          </p>
        )}
        {firebaseEnabled ? (
          <section aria-labelledby="settings-theme-title" className="mt-6">
            <h4 id="settings-theme-title" className="mb-3 text-sm font-semibold text-(--theme-text-900)">
              Tema
            </h4>
            <ThemeOptions value={theme} onChange={onThemeChange} />
          </section>
        ) : (
          // Sem o Firebase configurado, não há conta: a seção é só o tema (o cabeçalho já diz o que é).
          <ThemeOptions value={theme} onChange={onThemeChange} />
        )}
      </div>
    </>
  )
}
