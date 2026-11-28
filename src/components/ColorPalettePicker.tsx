import { Ban, Check } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '../lib/misc'
import { Popover } from './Popover'

/**
 * Uma cor da paleta: `hex` é o valor devolvido em `onChange` (e comparado com `value`); `swatch` é a cor pintada no
 * quadradinho, quando difere do valor (ex.: tema, cujo valor é a família do Tailwind); `dark` põe o ✓ em branco.
 */
type PaletteColor = { readonly name: string; readonly hex: string; readonly swatch?: string; readonly dark?: boolean }

type Props = {
  colors: readonly PaletteColor[]
  /** Cor atual (hexadecimal) ou undefined para "sem cor". */
  value: string | undefined
  onChange: (color: string | undefined) => void
  /** Título do painel, ex.: "Cor de fundo". */
  heading: string
  /** Nome acessível do botão (o nome da cor atual é acrescentado). */
  label: string
  /** Mostra a opção "Sem cor" no início da paleta. */
  allowNone?: boolean
  /** Conteúdo e estilo do botão que abre a paleta. */
  trigger: ReactNode
  triggerClassName: string
}

/** Botão que abre um popover com uma paleta de cores em grade (6 por linha), com ✓ na cor atual. */
export function ColorPalettePicker({
  colors,
  value,
  onChange,
  heading,
  label,
  allowNone,
  trigger,
  triggerClassName,
}: Props) {
  const current = colors.find((c) => c.hex === value?.toLowerCase())
  return (
    <Popover
      title={`${label}: ${current?.name ?? (value ? value : 'sem cor')}`}
      align="left"
      panelClassName="w-64 p-3"
      triggerClassName={triggerClassName}
      trigger={trigger}
    >
      {(close) => {
        const pick = (color: string | undefined) => {
          onChange(color)
          close()
        }
        return (
          <div>
            <p className="mb-2 text-xs font-medium text-(--theme-text-500)">{heading}</p>
            <PaletteGrid colors={colors} value={value} onChange={pick} label={label} allowNone={allowNone} />
          </div>
        )
      }}
    </Popover>
  )
}

const swatch =
  'grid aspect-square cursor-pointer place-items-center rounded-md ring-1 ring-slate-300 transition-transform outline-none hover:scale-110 focus-visible:ring-2 focus-visible:ring-slate-500'

/** Grade de cores (6 por linha) com ✓ na cor atual; opcionalmente com "Sem cor" no início. */
export function PaletteGrid({
  colors,
  value,
  onChange,
  label,
  allowNone,
}: Pick<Props, 'colors' | 'value' | 'onChange' | 'label' | 'allowNone'>) {
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-6 gap-1.5">
      {allowNone && (
        <button
          type="button"
          role="radio"
          aria-checked={!value}
          aria-label="Sem cor"
          title="Sem cor"
          onClick={() => onChange(undefined)}
          className={cn(swatch, 'bg-white text-(--theme-text-400)', !value && 'ring-2 ring-slate-900')}
        >
          {value ? <Ban size={14} /> : <Check size={14} className="text-(--theme-text-900)" />}
        </button>
      )}
      {colors.map((c) => {
        const selected = c.hex === value?.toLowerCase()
        return (
          <button
            key={c.hex}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={c.name}
            title={c.name}
            onClick={() => onChange(c.hex)}
            className={cn(swatch, selected && 'ring-2 ring-slate-900')}
            style={{ backgroundColor: c.swatch ?? c.hex }}
          >
            {selected && <Check size={14} className={c.dark ? 'text-white' : 'text-(--theme-text-900)'} />}
          </button>
        )
      })}
    </div>
  )
}
