import { Drawer } from '@base-ui/react/drawer'
import type { ReactNode } from 'react'
import { DrawerHeader } from './drawer-header'
import { drawerBackdropClass, drawerHandleClass, drawerPopupClass, drawerViewportClass } from './drawer-styles'

type Props = { open: boolean; onOpenChange: (open: boolean) => void; title: string; children: ReactNode }

/**
 * Painel lateral em telas menores (detalhes, filtros da agenda): sobe de baixo (Drawer do Base UI), com o cabeçalho
 * padrão dos drawers (só o título). Fecha arrastando para baixo, com Esc ou tocando fora.
 */
export function SummaryDrawer({ open, onOpenChange, title, children }: Props) {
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
            <DrawerHeader title={title} />
            <Drawer.Content className="min-h-0 w-full flex-1 overflow-y-auto overscroll-contain px-6 pt-3 pb-6">
              {children}
            </Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
