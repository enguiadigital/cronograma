import type { ReactNode } from 'react'
import { cn } from '../lib/misc'

/** Campo com ícone à esquerda (no lugar do rótulo, como no formulário de atividade). */
export function IconField({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className="relative">
      <span
        aria-hidden
        className="pointer-events-none absolute top-4.5 left-0.5 -translate-y-1/2 text-(--theme-text-400)"
      >
        {icon}
      </span>
      {children}
    </div>
  )
}

/** Opção do local (presencial ou online): pílula com ícone, preenchida quando escolhida. */
export function ModeOption({
  checked,
  onChange,
  icon,
  children,
}: {
  checked: boolean
  onChange: () => void
  icon: ReactNode
  children: ReactNode
}) {
  return (
    <label
      className={cn(
        'flex min-h-9 cursor-pointer items-center gap-2 rounded-full px-3.5 py-1 text-sm font-medium ring-1 transition-colors select-none has-focus-visible:ring-2 has-focus-visible:ring-offset-1',
        checked
          ? 'bg-(--theme-accent) text-white ring-(--theme-accent)'
          : 'text-(--theme-text-700) ring-slate-200 hover:bg-slate-50 has-focus-visible:ring-slate-400',
      )}
    >
      {/* Checkbox (e não rádio): clicar de novo na opção escolhida a desmarca (local não definido). */}
      <input type="checkbox" className="sr-only" checked={checked} onChange={onChange} />
      {icon}
      {children}
    </label>
  )
}

/** Linha de texto com ícone e a linha de baixo dos campos (no lugar deles) que, clicada, mostra os campos para editar. */
export function SummaryLine({
  icon,
  label,
  onClick,
  children,
}: {
  icon: ReactNode
  label: string
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      className="input relative block cursor-pointer pl-7! text-left"
    >
      <span
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-0.5 -translate-y-1/2 text-(--theme-text-400)"
      >
        {icon}
      </span>
      <span className="sr-only">{label}: </span>
      {children}
    </button>
  )
}
