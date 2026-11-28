/**
 * Tipo do último toque/clique na página (mouse, toque ou caneta). Serve para ignorar o "contextmenu" que o
 * celular dispara ao segurar o dedo (na grade, segurar é para arrastar, não para abrir o menu).
 */
let lastPointerType = 'mouse'

if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', (e) => (lastPointerType = e.pointerType), { capture: true, passive: true })
}

export const lastPointerWasTouch = () => lastPointerType === 'touch'
