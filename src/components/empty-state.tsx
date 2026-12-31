import type { ReactNode } from 'react'
import { cn } from '../lib/misc'

/**
 * Tela vazia (nenhum profissional, nenhum horário, link indisponível…), no mesmo visual em todo o app: no meio do
 * espaço, a ilustração (`art`; ou um ícone num círculo, `icon`), o título, o texto e, embaixo, a ação (um botão).
 * A referência é a lista de Profissionais sem nenhum.
 */
export function EmptyState({
  icon,
  art,
  title,
  text,
  action,
  wide = false,
  className,
}: {
  /** Ícone (do lucide, com `size={24}`), num círculo cinza claro. */
  icon?: ReactNode
  /** Ilustração própria, no lugar do ícone. */
  art?: ReactNode
  title: string
  text?: ReactNode
  action?: ReactNode
  /** Mais largo (título comprido, que não cabe numa linha na largura padrão). */
  wide?: boolean
  className?: string
}) {
  return (
    <div
      className={cn(
        'm-auto flex flex-col items-center px-6 py-12 text-center',
        wide ? 'max-w-xl' : 'max-w-md',
        className,
      )}
    >
      {art ??
        (icon && (
          <span aria-hidden className="grid size-14 place-items-center rounded-full bg-slate-100 text-(--theme-icon)">
            {icon}
          </span>
        ))}
      <h3
        className={cn(
          'text-lg font-semibold text-balance text-(--theme-text-900)',
          (art != null || icon != null) && 'mt-6',
        )}
      >
        {title}
      </h3>
      {text && <p className="mt-1.5 text-sm text-pretty text-(--theme-text-500)">{text}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}
