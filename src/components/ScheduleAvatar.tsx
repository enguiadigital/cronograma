import { cn } from '../lib/misc'
import { isScheduleColor, tailwindShade } from '../lib/palette'

/** Iniciais do nome (até duas letras). */
function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  const letters = words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? '?').slice(0, 2)
  return letters.toLocaleUpperCase('pt-BR')
}

const SIZES = {
  sm: 'size-5 rounded text-[9px]',
  md: 'size-8 rounded-md text-xs',
  lg: 'size-14 rounded-xl text-lg',
}

/**
 * Ícone do cronograma: quadrado com as iniciais, no tom 700 da família de cor do cronograma
 * (sem cor: escuro). `color` pode ser a cor salva ou a de um rascunho (prévia nas configurações).
 */
export function ScheduleAvatar({
  name,
  color,
  size,
  className,
}: {
  name: string
  color: string | undefined
  size: keyof typeof SIZES
  className?: string
}) {
  return (
    <span
      aria-hidden
      className={cn('grid shrink-0 place-items-center font-semibold text-white', SIZES[size], className)}
      style={{ backgroundColor: isScheduleColor(color) ? tailwindShade(color, 700) : 'var(--color-slate-900)' }}
    >
      {initials(name)}
    </span>
  )
}
