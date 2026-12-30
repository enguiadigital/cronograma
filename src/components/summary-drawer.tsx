import { Drawer } from '@base-ui/react/drawer'
import type { ReactNode } from 'react'
import { drawerBackdropClass, drawerHandleClass, drawerPopupClass, drawerViewportClass } from './drawer-styles'

type Props = { open: boolean; onOpenChange: (open: boolean) => void; title?: string; children: ReactNode }

/**
 * Painel lateral em telas menores ("Mais detalhes", filtros da agenda): sobe de baixo (Drawer do Base UI). Fecha
 * arrastando para baixo, com Esc ou tocando fora (sem botão de fechar).
 */
export function SummaryDrawer({ open, onOpenChange, title = 'Mais detalhes', children }: Props) {
  return (
    <Drawer.Root open={open} onOpenChange={(next) => onOpenChange(next)}>
      <Drawer.Portal>
        <Drawer.Backdrop className={drawerBackdropClass} />
        <Drawer.Viewport className={drawerViewportClass}>
          <Drawer.Popup
            // Marca de modal aberto: os atalhos da grade param enquanto o painel está aberto.
            data-modal
            className={drawerPopupClass}
          >
            {/* Alça: indica que dá para arrastar para baixo e fechar. */}
            <div aria-hidden className={drawerHandleClass} />
            <Drawer.Content className="mx-auto min-h-0 w-full max-w-lg flex-1 overflow-y-auto overscroll-contain px-5 pt-3 pb-6">
              <Drawer.Title className="mb-4 text-base font-semibold text-(--theme-text-900)">{title}</Drawer.Title>
              {children}
            </Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
