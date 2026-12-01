/**
 * Estilos comuns dos drawers do celular (Drawer do Base UI): horas na semana, popover de atividade e
 * modais (ex.: grade do cronograma). Horas e modais têm altura fixa, quase a tela toda (sobra uma faixa no topo); o da atividade
 * fica só da altura do conteúdo, até esse mesmo máximo.
 *
 * O "bleed" (3rem a mais de altura, compensado com margem negativa e padding embaixo) evita uma fresta na borda
 * de baixo durante a mola da animação.
 */

/** Media query do celular, onde popover e modais viram drawers. */
export const SMALL_SCREEN = '(max-width: 639px)'

export const drawerBackdropClass =
  'fixed inset-0 z-50 min-h-dvh bg-slate-900 opacity-[calc(0.4*(1-var(--drawer-swipe-progress)))] transition-opacity duration-[450ms] ease-[cubic-bezier(0.32,0.72,0,1)] data-ending-style:opacity-0 data-ending-style:duration-[calc(var(--drawer-swipe-strength)*400ms)] data-starting-style:opacity-0 data-swiping:duration-0 print:hidden supports-[-webkit-touch-callout:none]:absolute'

export const drawerViewportClass = 'fixed inset-0 z-50 flex items-end justify-center print:hidden'

const drawerPopupBase =
  'theme-neutral relative -mb-12 flex w-full flex-col overflow-hidden rounded-t-2xl bg-white pb-[calc(env(safe-area-inset-bottom,0px)+3rem)] shadow-xl outline-none [transform:translateY(var(--drawer-swipe-movement-y))] transition-transform duration-[450ms] ease-[cubic-bezier(0.32,0.72,0,1)] data-ending-style:[transform:translateY(calc(100%-3rem+2px))] data-ending-style:duration-[calc(var(--drawer-swipe-strength)*400ms)] data-starting-style:[transform:translateY(calc(100%-3rem+2px))] data-swiping:select-none'

/** Drawer com altura fixa, quase a tela toda (horas na semana e modais). */
export const drawerPopupClass = `${drawerPopupBase} h-[calc(100dvh-2.5rem+3rem)]`

/** Drawer só da altura do conteúdo, até o mesmo máximo (rola por dentro se passar): popover da atividade. */
export const drawerPopupFitClass = `${drawerPopupBase} max-h-[calc(100dvh-2.5rem+3rem)]`

/** Alça no topo: indica que dá para arrastar para baixo e fechar. */
export const drawerHandleClass = 'mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-slate-300'
