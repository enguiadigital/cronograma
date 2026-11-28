import { Pencil } from 'lucide-react'
import { SCHEDULE_COLORS, tailwindShade } from '../lib/palette'
import { ColorPalettePicker } from './ColorPalettePicker'
import { ScheduleAvatar } from './ScheduleAvatar'

/** Valor do "Padrão" na paleta (o tema sem cor é `undefined`). */
const DEFAULT_KEY = 'default'

/** "Padrão" (escuro) e as famílias de cor do Tailwind, cada quadradinho no tom 700 (a cor do ícone do cronograma). */
const THEME_COLORS = [
  { name: 'Padrão', hex: DEFAULT_KEY, swatch: 'var(--color-slate-900)', dark: true },
  ...SCHEDULE_COLORS.map((c) => ({ name: c.name, hex: c.key, swatch: tailwindShade(c.key, 700), dark: true })),
]

/**
 * Tema do cronograma: a prévia do ícone (iniciais de `name` na cor do tema) com um botão ✎ no canto, igual ao de
 * editar do bloco da atividade, que abre a paleta num popover (como a cor da categoria).
 * `value`/`onChange`: família de cor do Tailwind, ou `undefined` (Padrão).
 */
export function ScheduleThemePicker({
  name,
  value,
  onChange,
}: {
  name: string
  value: string | undefined
  onChange: (color: string | undefined) => void
}) {
  return (
    <div className="relative shrink-0">
      <ScheduleAvatar name={name || '?'} color={value} size="lg" />
      <ColorPalettePicker
        colors={THEME_COLORS}
        value={value ?? DEFAULT_KEY}
        onChange={(c) => c && onChange(c === DEFAULT_KEY ? undefined : c)}
        heading="Tema do cronograma"
        label="Editar tema"
        triggerClassName="absolute -right-1.5 -bottom-1.5 grid size-6 cursor-pointer place-items-center rounded-full bg-(--theme-accent) text-white shadow-sm ring-2 ring-white outline-none hover:bg-[color-mix(in_oklab,var(--theme-accent)_85%,white)] focus-visible:ring-(--theme-accent) focus-visible:ring-offset-1"
        trigger={<Pencil size={13} strokeWidth={2.25} aria-hidden />}
      />
    </div>
  )
}
