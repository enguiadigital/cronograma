import { Check } from 'lucide-react'
import { cn } from '../lib/misc'
import { THEME_COLORS, tailwindShade } from '../lib/palette'
import { TooltipButton } from './Tooltip'

/** Valor do "Padrão" na paleta (o tema sem cor é `undefined`). */
const DEFAULT_KEY = 'default'

/** "Padrão" (escuro) e as famílias de cor do Tailwind, cada quadradinho no tom 700 (a cor do ícone). */
const PALETTE = [
  { name: 'Padrão', hex: DEFAULT_KEY, swatch: 'var(--color-slate-900)' },
  ...THEME_COLORS.map((c) => ({ name: c.name, hex: c.key, swatch: tailwindShade(c.key, 700) })),
]

/**
 * Tema do cronograma: todas as cores à mostra (sem popover), como as bolinhas dos dias da semana, com ✓ na atual.
 * `value`/`onChange`: família de cor do Tailwind, ou `undefined` (Padrão).
 */
export function ScheduleThemePicker({
  value,
  onChange,
}: {
  value: string | undefined
  onChange: (color: string | undefined) => void
}) {
  const current = value ?? DEFAULT_KEY
  return (
    <fieldset>
      <legend className="label mb-1.5">Tema</legend>
      <div className="flex flex-wrap gap-1.5">
        {PALETTE.map((c) => {
          const checked = c.hex === current
          return (
            <TooltipButton
              key={c.hex}
              render={<label />}
              content={c.name}
              side="top"
              className={cn(
                'grid size-9 cursor-pointer place-items-center rounded-full text-white transition-transform hover:scale-110 has-focus-visible:ring-2 has-focus-visible:ring-slate-400 has-focus-visible:ring-offset-2',
                checked && 'ring-2 ring-(--theme-text-900) ring-offset-2',
              )}
              style={{ backgroundColor: c.swatch }}
            >
              <input
                type="radio"
                name="schedule-theme"
                className="sr-only"
                checked={checked}
                onChange={() => onChange(c.hex === DEFAULT_KEY ? undefined : c.hex)}
                aria-label={c.name}
              />
              {checked && <Check size={16} strokeWidth={2.5} aria-hidden />}
            </TooltipButton>
          )
        })}
      </div>
    </fieldset>
  )
}
