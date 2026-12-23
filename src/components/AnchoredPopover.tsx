import { Drawer } from '@base-ui/react/drawer'
import { Popover } from '@base-ui/react/popover'
import { ChevronLeft, X } from 'lucide-react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode, RefObject } from 'react'
import { cn } from '../lib/misc'
import { TooltipButton } from './Tooltip'
import {
  SMALL_SCREEN,
  drawerBackdropClass,
  drawerHandleClass,
  drawerPopupFitClass,
  drawerViewportClass,
} from './drawerStyles'

type Props = {
  /** Aberto; ao virar false, o popover anima o fechamento e então chama `onClosed`. */
  open?: boolean
  onClosed?: () => void
  /** Título do popover, exibido no header (à esquerda) e usado como nome acessível. */
  label: string
  /** Elemento ao lado do qual o popover aparece. */
  getAnchor: () => Element | null
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  /** Botões de ícone no header, à direita, ao lado do fechar. */
  actions?: ReactNode
  /**
   * Tela interna (ex.: categorias): o header mostra ‹ e este título à esquerda, e Esc volta (chama `onBack`) em vez
   * de fechar o popover. `action`, se houver, fica no lugar do × (ex.: o botão de editar). `hideButton` esconde o ‹
   * (o Esc continua chamando `onBack`); `hideClose` esconde o ×.
   */
  back?: { title: string; onBack: () => void; action?: ReactNode; hideButton?: boolean; hideClose?: boolean }
  /**
   * Posição em relação à âncora (padrão: à direita dela, topos alinhados, 8px de distância). `sideOffset` e
   * `alignOffset` podem depender do tamanho da âncora (ex.: `-height` põe o topo do popover no topo dela).
   */
  placement?: {
    side?: 'right' | 'bottom'
    align?: 'start' | 'center' | 'end'
    sideOffset?: number | ((data: { anchor: { width: number; height: number } }) => number)
    alignOffset?: number | ((data: { anchor: { width: number; height: number } }) => number)
  }
  /** Campo focado ao abrir, no computador (padrão: o próprio popover). No celular, sempre o drawer. */
  initialFocus?: RefObject<HTMLElement | null>
}

/**
 * Popover não modal (Popover do Base UI) ancorado a um elemento, aberto enquanto estiver montado:
 * aparece à direita dele (ou à esquerda, se não couber) e acompanha a rolagem. Fecha com Esc ou com um
 * clique fora, sem bloquear: o mesmo clique segue para o que está embaixo (abrir outra atividade, arrastar,
 * criar na grade…). Com um modal aberto por cima (ex.: uma confirmação), cliques e Esc não o fecham. No celular vira um drawer que sobe de baixo (Drawer do Base UI).
 */
export function AnchoredPopover({
  open = true,
  onClosed,
  label,
  getAnchor,
  onClose,
  children,
  footer,
  actions,
  back,
  placement = {},
  initialFocus,
}: Props) {
  const popupRef = useRef<HTMLDivElement>(null)
  const [small, setSmall] = useState(() => window.matchMedia(SMALL_SCREEN).matches)
  useEffect(() => {
    const media = window.matchMedia(SMALL_SCREEN)
    const sync = () => setSmall(media.matches)
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])

  // Monta fechado e abre no quadro seguinte: assim o Base UI anima a entrada (montar já aberto não anima).
  const [entered, setEntered] = useState(false)
  useEffect(() => {
    const frame = requestAnimationFrame(() => setEntered(true))
    return () => cancelAnimationFrame(frame)
  }, [])

  // Elemento focado ao abrir (ex.: a atividade), para devolver o foco a ele ao fechar.
  const [previous] = useState(() => document.activeElement as HTMLElement | null)
  // Âncora: o elemento enquanto aberto. Ao fechar, a última posição conhecida dele (o Base UI guarda a referência
  // do elemento, e ele pode sumir — bloco provisório descartado, atividade excluída —, o que jogaria o popover
  // para o canto da tela durante a animação de saída).
  const lastRect = useRef<DOMRect | null>(null)
  // O elemento da âncora pode ser trocado por outro (ex.: ao criar, o bloco provisório muda de dia/coluna quando o
  // dia inicial é desmarcado). Ele é lido depois de a grade atualizar o DOM: a função `getAnchor` passada direto
  // seria resolvida antes, ainda com o elemento antigo (já fora da página), e o popover iria para o topo da tela.
  const [anchorEl, setAnchorEl] = useState<Element | null>(() => getAnchor())
  // Sem dependências de propósito: confere a âncora a cada renderização (o setState só ocorre quando ela muda).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    if (!open) return
    const el = getAnchor()
    if (!el) return
    lastRect.current = el.getBoundingClientRect()
    // eslint-disable-next-line react/set-state-in-effect -- medir o DOM depois de montado é o caso de uso
    if (el !== anchorEl) setAnchorEl(el)
  })
  const frozenAnchor = useMemo(
    () => ({
      getBoundingClientRect: () => lastRect.current ?? new DOMRect(window.innerWidth / 2, window.innerHeight / 2, 0, 0),
    }),
    [],
  )
  const anchor = open ? (anchorEl?.isConnected ? anchorEl : getAnchor) : frozenAnchor

  const handleOpenChangeComplete = (isOpen: boolean) => {
    // (só depois de ter aberto: o "fechado" inicial, antes de entrar, não conta)
    if (!isOpen && entered) onClosed?.()
  }
  const handleOpenChange = (next: boolean, details: { reason: string; event: Event }) => {
    if (next) return
    const modalOpen = document.querySelector('[data-modal]') !== null
    if (details.reason === 'escape-key' && modalOpen) return
    // Numa tela interna, Esc volta para a anterior.
    if (details.reason === 'escape-key' && back) return back.onBack()
    if (details.reason === 'outside-press') {
      if (modalOpen) return
      // Camadas flutuantes abertas a partir do popover (ex.: lista do select) contam como dentro.
      const target = details.event.target as Element | null
      if (target?.closest?.('[data-floating-layer]')) return
      // Clique na própria âncora (a atividade ou a área selecionada, que deixa o clique passar para a grade): quem a
      // trata decide (ex.: um novo clique mantém aberto, ou desfaz a seleção).
      const anchor = getAnchor()
      if (target && anchor?.contains(target)) return
      const { clientX: x, clientY: y } = details.event as PointerEvent
      const r = anchor?.getBoundingClientRect()
      if (r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return
    }
    onClose()
  }

  /**
   * Header: à esquerda, o título (ou ‹ e o título da tela interna); à direita, as ações (ex.: excluir) e o ×. Ocupa a
   * própria faixa (não fica por cima do conteúdo). `close` é o × do Popover ou do Drawer.
   */
  const header = (close: ReactNode) => (
    // Espaço em cima igual ao das laterais e de baixo (24px até o título; os botões de 36px ficam 8px acima dele).
    <div data-close className="flex shrink-0 items-center gap-0.5 px-4 pt-4">
      {back ? (
        <>
          {back.hideButton ? null : (
            <TooltipButton onClick={back.onBack} content="Voltar" side="bottom" className="btn-icon" aria-label="Voltar">
              <ChevronLeft size={18} />
            </TooltipButton>
          )}
          <h2
            className={cn(
              'min-w-0 flex-1 truncate text-sm font-semibold text-(--theme-text-900)',
              // Sem o ‹, alinhado ao conteúdo (como o título do formulário).
              back.hideButton && 'pl-2',
            )}
          >
            {back.title}
          </h2>
        </>
      ) : (
        <h2 className="min-w-0 flex-1 truncate pl-2 text-sm font-semibold text-(--theme-text-900)">{label}</h2>
      )}
      {!back && actions}
      {back?.hideClose ? null : (back?.action ?? close)}
    </div>
  )

  const body = (
    <>
      <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-6 pt-1 pb-3">
        {children}
      </div>
      {footer && (
        // Sem borda em cima; embaixo, o mesmo espaço das laterais (24px). Em cima, 12px + os 12px do fim do conteúdo
        // (pb-3) = 24px também entre o último campo e o rodapé.
        <div className="flex shrink-0 items-center gap-2 px-6 pt-3 pb-6">{footer}</div>
      )}
    </>
  )

  // Celular: drawer que sobe de baixo (arrastar para baixo, tocar fora ou Esc fecham).
  if (small)
    return (
      <Drawer.Root
        open={open && entered}
        onOpenChangeComplete={handleOpenChangeComplete}
        onOpenChange={handleOpenChange}
      >
        <Drawer.Portal>
          <Drawer.Backdrop className={drawerBackdropClass} />
          <Drawer.Viewport className={drawerViewportClass}>
            <Drawer.Popup
              ref={popupRef}
              aria-label={label}
              initialFocus={popupRef}
              finalFocus={() => (previous?.isConnected ? previous : false)}
              className={drawerPopupFitClass}
            >
              {/* Alça: indica que dá para arrastar para baixo e fechar. */}
              <div aria-hidden className={drawerHandleClass} />
              {/* Sem o ×: no celular fecha arrastando para baixo, tocando fora ou com Cancelar. */}
              {header(null)}
              <Drawer.Content className="flex min-h-0 flex-1 flex-col">{body}</Drawer.Content>
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    )

  return (
    <Popover.Root
      open={open && entered}
      modal={false}
      onOpenChangeComplete={handleOpenChangeComplete}
      onOpenChange={handleOpenChange}
    >
      <Popover.Portal>
        <Popover.Positioner
          anchor={anchor}
          side={placement.side ?? 'right'}
          align={placement.align ?? 'start'}
          alignOffset={placement.alignOffset ?? 0}
          sideOffset={placement.sideOffset ?? 8}
          collisionPadding={8}
          positionMethod="fixed"
          className="z-50 outline-none print:hidden"
        >
          <Popover.Popup
            ref={popupRef}
            aria-label={label}
            // Foca o próprio popover (não um campo): Tab leva aos campos, e Delete/atalhos continuam
            // funcionando logo após abrir.
            initialFocus={initialFocus ?? popupRef}
            finalFocus={() => (previous?.isConnected ? previous : false)}
            className={cn(
              'theme-neutral flex flex-col bg-white shadow-xl ring-1 ring-slate-200 outline-none',
              // Animação ao abrir e fechar: aparece crescendo a partir do lado da atividade.
              'max-h-[min(calc(100dvh-16px),var(--available-height))] w-96 origin-(--transform-origin) rounded-xl transition-[opacity,scale] duration-150 ease-out data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0',
            )}
          >
            {header(
              <TooltipButton
                render={<Popover.Close />}
                content="Fechar"
                side="bottom"
                className="btn-icon"
                aria-label="Fechar"
              >
                <X size={16} />
              </TooltipButton>,
            )}
            {body}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}
