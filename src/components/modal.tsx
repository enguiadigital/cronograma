import { Dialog } from '@base-ui/react/dialog'
import { Drawer } from '@base-ui/react/drawer'
import { X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useMediaQuery } from '../hooks/use-media-query'
import { cn } from '../lib/misc'
import {
  SMALL_SCREEN,
  drawerBackdropClass,
  drawerHandleClass,
  drawerPopupClass,
  drawerViewportClass,
} from './drawer-styles'
import { DrawerHeader } from './drawer-header'
import { TooltipButton } from './tooltip'

type Props = {
  /** Aberto (padrão). Ao virar false, o modal anima a saída e então chama `onClosed`. */
  open?: boolean
  onClosed?: () => void
  title: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  /** Ações no cabeçalho, à esquerda do × (ex.: excluir), como no popover da atividade. */
  actions?: ReactNode
  size?: 'md' | 'lg'
  /** Classes da área de conteúdo (substitui o padrão com rolagem e espaçamento). */
  bodyClassName?: string
  /** Sem a barra do título: o título fica só para leitores de tela e o × flutua no canto superior direito. */
  hideHeader?: boolean
  /** Altura fixa (não muda ao trocar de seção/conteúdo); o conteúdo rola por dentro. */
  fixedHeight?: boolean
}

/**
 * Modal (Dialog do Base UI), aberto enquanto estiver montado. Fecha com Esc, clique fora ou no ×
 * (chamando `onClose`). Foco inicial: um campo marcado com `[data-autofocus]`, senão o primeiro campo
 * do conteúdo, senão o próprio modal; ao fechar, o foco volta para onde estava. No celular vira um drawer que sobe
 * de baixo (fecha também arrastando para baixo), com a mesma altura dos outros drawers.
 */
export function Modal({
  open = true,
  onClosed,
  title,
  onClose,
  children,
  footer,
  actions,
  size = 'md',
  bodyClassName,
  hideHeader = false,
  fixedHeight = false,
}: Props) {
  const popupRef = useRef<HTMLDivElement>(null)
  // Monta fechado e abre no quadro seguinte: assim o Base UI anima a entrada.
  const [entered, setEntered] = useState(false)
  useEffect(() => {
    const frame = requestAnimationFrame(() => setEntered(true))
    return () => cancelAnimationFrame(frame)
  }, [])
  const small = useMediaQuery(SMALL_SCREEN)

  // Título e × (os do Drawer no celular, os do Dialog no resto).
  const Title = small ? Drawer.Title : Dialog.Title
  const Close = small ? Drawer.Close : Dialog.Close
  const header = hideHeader ? (
    <>
      <Title className="sr-only">{title}</Title>
      <TooltipButton
        render={<Close />}
        content="Fechar"
        side="bottom"
        className="btn-icon absolute top-2.5 right-2.5 z-10"
        aria-label="Fechar"
      >
        <X size={18} />
      </TooltipButton>
    </>
  ) : (
    <div className="flex items-center gap-0.5 py-3.5 pr-4 pl-6">
      <Title className="min-w-0 flex-1 truncate text-base font-semibold text-(--theme-text-900)">{title}</Title>
      {actions}
      <TooltipButton render={<Close />} content="Fechar" side="bottom" className="btn-icon" aria-label="Fechar">
        <X size={18} />
      </TooltipButton>
    </div>
  )
  const content = (
    <>
      <div data-modal-body className={bodyClassName ?? 'min-h-0 flex-1 overflow-y-auto px-6 py-4'}>
        {children}
      </div>
      {footer && <div className="flex flex-wrap items-center gap-2 px-6 py-3">{footer}</div>}
    </>
  )

  if (small)
    return (
      <Drawer.Root
        open={open && entered}
        onOpenChange={(next) => !next && onClose()}
        onOpenChangeComplete={(isOpen) => {
          if (!isOpen && entered) onClosed?.()
        }}
      >
        <Drawer.Portal>
          <Drawer.Backdrop className={drawerBackdropClass} />
          <Drawer.Viewport className={drawerViewportClass}>
            {/* (sem foco inicial num campo: no celular abriria o teclado por cima do drawer) */}
            <Drawer.Popup ref={popupRef} data-modal className={drawerPopupClass}>
              <div aria-hidden className={drawerHandleClass} />
              <Drawer.Content className="relative flex min-h-0 flex-1 flex-col">
                {/* O cabeçalho padrão dos drawers (título e ações, sem ×; sem cabeçalho, só o título para leitores de tela). */}
                {hideHeader ? (
                  <Drawer.Title className="sr-only">{title}</Drawer.Title>
                ) : (
                  <DrawerHeader title={title} actions={actions} />
                )}
                {content}
              </Drawer.Content>
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    )

  return (
    <Dialog.Root
      open={open && entered}
      onOpenChange={(next) => !next && onClose()}
      onOpenChangeComplete={(isOpen) => {
        if (!isOpen && entered) onClosed?.()
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 print:hidden" />
        {/* Centralizado com inset-0 + margin auto, sem transform: um transform faria os popovers `fixed`
            de dentro (ex.: a paleta de cores) se posicionarem em relação ao modal, e não à tela. */}
        <Dialog.Popup
          ref={popupRef}
          // Marca de modal aberto (popovers por baixo, como o da atividade, não fecham com cliques/Esc nele).
          data-modal
          initialFocus={() => {
            const body = popupRef.current?.querySelector('[data-modal-body]')
            return (
              body?.querySelector<HTMLElement>('[data-autofocus]') ??
              body?.querySelector<HTMLElement>('input:not([type=hidden]), select, textarea') ??
              true
            )
          }}
          className={cn(
            'theme-neutral fixed inset-0 z-50 m-auto flex max-h-[calc(100dvh-2rem)] flex-col rounded-2xl bg-white shadow-xl outline-none transition-[scale,opacity] duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 print:hidden',
            size === 'lg' ? 'w-[min(42rem,calc(100vw-2rem))]' : 'w-[min(28rem,calc(100vw-2rem))]',
            fixedHeight ? 'h-[min(36rem,calc(100dvh-2rem))]' : 'h-fit',
            hideHeader && 'overflow-hidden',
          )}
        >
          {header}
          {content}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
