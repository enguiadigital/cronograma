import { Popover as BasePopover } from '@base-ui/react/popover'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { cn } from '../lib/misc'
import { TooltipButton } from './Tooltip'

type Props = {
  /** Conteúdo do botão que abre o painel. */
  trigger: ReactNode
  /** Texto do tooltip e do leitor de tela para o botão. */
  title: string
  triggerClassName?: string
  /** Lado em que o painel se alinha ao botão. */
  align?: 'left' | 'right'
  panelClassName?: string
  /** Recebe `close` para fechar o painel a partir de um item. */
  children: (close: () => void) => ReactNode
}

/**
 * Botão com painel suspenso (Popover do Base UI), abaixo do botão (ou acima, se não couber).
 * Fecha ao clicar fora ou com Esc; dentro de um modal, o Esc fecha só o painel.
 */
export function Popover({ trigger, title, triggerClassName, align = 'right', panelClassName, children }: Props) {
  const [open, setOpen] = useState(false)
  return (
    <BasePopover.Root open={open} onOpenChange={setOpen}>
      {/* Tooltip com o `title` (escondido enquanto o painel está aberto). */}
      <TooltipButton
        render={<BasePopover.Trigger />}
        content={title}
        side="top"
        tooltipDisabled={open}
        className={cn('print:hidden', triggerClassName ?? 'btn btn-ghost btn-sm px-2')}
        aria-label={title}
      >
        {trigger}
      </TooltipButton>
      <BasePopover.Portal>
        <BasePopover.Positioner
          side="bottom"
          align={align === 'left' ? 'start' : 'end'}
          sideOffset={6}
          collisionPadding={8}
          positionMethod="fixed"
          className="z-60 outline-none"
        >
          <BasePopover.Popup
            data-popover-panel
            className={cn(
              'theme-neutral origin-(--transform-origin) rounded-xl border border-(--theme-border) bg-white p-1 shadow-lg outline-none transition-[scale,opacity] duration-100 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0',
              panelClassName,
            )}
          >
            {children(() => setOpen(false))}
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  )
}
