import { Drawer } from '@base-ui/react/drawer'
import type { ReactNode } from 'react'

/**
 * Cabeçalho padrão dos drawers do celular (detalhes, filtros, popovers e modais): o título à esquerda e, à direita,
 * as ações (ex.: excluir). Sem ×: o drawer fecha arrastando para baixo, tocando fora ou com Esc. Fica logo abaixo da
 * alça; o conteúdo vem embaixo, com 24px nas laterais.
 */
export function DrawerHeader({ title, actions }: { title: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex min-h-11 shrink-0 items-center gap-0.5 pt-2 pr-4 pb-1 pl-6">
      <Drawer.Title className="min-w-0 flex-1 truncate text-base font-semibold text-(--theme-text-900)">
        {title}
      </Drawer.Title>
      {actions}
    </div>
  )
}
