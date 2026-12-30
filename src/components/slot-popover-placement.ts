import type { PopoverPlacement } from './anchored-popover'

/**
 * Posição do popover de um horário da agenda. Na lista: no centro da tela (na horizontal), com o topo no topo da linha.
 * Na grade (o bloco tem `data-grid-slot`): como o da atividade na grade do cronograma — à direita do bloco (ou à
 * esquerda, se não couber), alinhado em cima. Decide pelo elemento que está na tela ao abrir.
 */
export function slotPopoverPlacement(getAnchor: () => Element | null): PopoverPlacement {
  if (getAnchor()?.hasAttribute('data-grid-slot')) return {}
  return {
    side: 'bottom',
    align: 'center',
    sideOffset: ({ anchor }) => -anchor.height,
    alignOffset: () => {
      const r = getAnchor()?.getBoundingClientRect()
      return r ? window.innerWidth / 2 - (r.left + r.width / 2) : 0
    },
  }
}
