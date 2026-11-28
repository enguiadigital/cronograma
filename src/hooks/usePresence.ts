import { useState } from 'react'

/**
 * Mantém um conteúdo na tela enquanto ele anima a saída.
 * `value` é o que deve estar aberto agora (ou falso/nulo). Devolve `shown` (o último valor aberto, que continua
 * montado durante o fechamento), `open` e `onClosed` — chame-o quando a animação de saída terminar.
 */
export function usePresence<T>(value: T | null | undefined | false) {
  const [shown, setShown] = useState<T | null>(value || null)
  if (value && value !== shown) setShown(value)
  return {
    shown,
    open: Boolean(value),
    onClosed: () => {
      if (!value) setShown(null)
    },
  }
}
