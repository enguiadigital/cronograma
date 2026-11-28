import { Drawer } from '@base-ui/react/drawer'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { TooltipButton } from './Tooltip'
import { drawerBackdropClass, drawerHandleClass, drawerPopupClass, drawerViewportClass } from './drawerStyles'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  children: ReactNode
}

/**
 * "Horas na semana" em telas menores: painel que sobe de baixo (Drawer do Base UI). Fecha arrastando para baixo,
 * pelo ×, com Esc ou tocando fora.
 */
export function HoursDrawer({ open, onOpenChange, children }: Props) {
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
              <div className="mb-4 flex items-center justify-between gap-2">
                <Drawer.Title className="text-base font-semibold text-(--theme-text-900)">Horas na semana</Drawer.Title>
                <TooltipButton
                  render={<Drawer.Close />}
                  content="Fechar"
                  side="bottom"
                  className="btn-icon"
                  aria-label="Fechar"
                >
                  <X size={18} />
                </TooltipButton>
              </div>
              {children}
            </Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
