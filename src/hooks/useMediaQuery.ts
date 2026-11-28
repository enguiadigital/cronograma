import { useCallback, useSyncExternalStore } from 'react'

/** Se a media query (ex.: `(max-width: 1023px)`) vale agora; atualiza quando a tela muda. */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const media = window.matchMedia(query)
      media.addEventListener('change', onChange)
      return () => media.removeEventListener('change', onChange)
    },
    [query],
  )
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches)
}
