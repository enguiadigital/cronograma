import { Link2 } from 'lucide-react'
import { cn } from '../lib/misc'

/**
 * Bolinha pequena com o ícone de link, no canto de baixo da bolinha de um cronograma compartilhado por link (a bolinha
 * precisa ser `relative`). O aro tem a cor do fundo em volta (`ringClass`), para destacar do contorno da bolinha.
 */
export function ShareBadge({ ringClass = 'ring-(--theme-bg)' }: { ringClass?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'absolute -right-1 -bottom-1 grid size-4 place-items-center rounded-full bg-(--theme-accent) text-white ring-2',
        ringClass,
      )}
    >
      <Link2 size={10} strokeWidth={2.5} />
    </span>
  )
}
