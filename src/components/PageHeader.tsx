import type { ReactNode } from 'react'

/**
 * Header de uma página (agenda e, no celular, as abas Cronogramas e Configurações): 60px de altura, título no meio e
 * as pontas livres — à esquerda (no celular, o logo) e à direita (a ação da página). Fica parado; quem rola é o
 * conteúdo embaixo.
 */
export function PageHeader({ title, start, end }: { title: ReactNode; start?: ReactNode; end?: ReactNode }) {
  return (
    <div className="grid min-h-15 shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-2 p-3">
      <div className="flex justify-self-start">{start}</div>
      <h2 className="min-w-0 truncate px-1.5 py-0.5 text-center text-base font-semibold text-(--theme-text-900) sm:text-lg">
        {title}
      </h2>
      <div className="flex justify-self-end">{end}</div>
    </div>
  )
}
