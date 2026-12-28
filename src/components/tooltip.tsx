import { Tooltip as BaseTooltip } from '@base-ui/react/tooltip'
import type { ComponentProps, ReactElement, ReactNode } from 'react'

type Props = Omit<ComponentProps<'button'>, 'content'> & {
  /** Texto do tooltip. */
  content: ReactNode
  side?: 'top' | 'right' | 'bottom' | 'left'
  /** Não mostra o tooltip (ex.: enquanto um menu do mesmo botão está aberto). */
  tooltipDisabled?: boolean
  /** Elemento a renderizar no lugar do `<button>` (ex.: `<Menu.Trigger />`, para o botão também abrir um menu). */
  render?: ReactElement
}

/** Botão com tooltip (Base UI). Envolva grupos com `<TooltipProvider>` para o atraso ser compartilhado. */
export function TooltipButton({ content, side = 'right', tooltipDisabled, render, children, ...buttonProps }: Props) {
  return (
    <BaseTooltip.Root disabled={tooltipDisabled}>
      <BaseTooltip.Trigger delay={300} render={render ?? <button type="button" />} {...buttonProps}>
        {children}
      </BaseTooltip.Trigger>
      <BaseTooltip.Portal>
        <BaseTooltip.Positioner side={side} sideOffset={8} className="z-80">
          <BaseTooltip.Popup className="max-w-60 origin-(--transform-origin) rounded-md bg-slate-900 px-2 py-1 text-xs font-medium text-white shadow-md transition-[scale,opacity] duration-100 data-ending-style:scale-95 data-ending-style:opacity-0 data-instant:transition-none data-starting-style:scale-95 data-starting-style:opacity-0">
            {content}
          </BaseTooltip.Popup>
        </BaseTooltip.Positioner>
      </BaseTooltip.Portal>
    </BaseTooltip.Root>
  )
}

export const TooltipProvider = BaseTooltip.Provider
