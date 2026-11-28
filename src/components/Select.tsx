import { Combobox } from '@base-ui/react/combobox'
import { Check, ChevronDown, Plus, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { cn } from '../lib/misc'

export type SelectOption = {
  value: string
  label: string
  /** Cor exibida numa bolinha ao lado do texto. */ color?: string
}

type Props = {
  id?: string
  /** Rótulo visível (associado ao botão pelo próprio Base UI). */
  label: string
  value: string
  options: SelectOption[]
  onChange: (value: string) => void
  /** Texto do campo de busca. */
  searchPlaceholder?: string
  /** Mensagem quando a busca não encontra nada (sem `onCreate`). */
  emptyMessage?: string
  /**
   * Quando a busca não encontra nada, mostra um botão para criar a opção com o texto buscado
   * (também acionado com Enter). Recebe o texto digitado.
   */
  onCreate?: (query: string) => void
  /** Texto do botão de criar, ex.: (q) => `Criar categoria “${q}”`. */
  createLabel?: (query: string) => string
  /** Classes do rótulo (padrão: `label`; `sr-only` deixa o rótulo só para leitores de tela). */
  labelClassName?: string
  /** Ícone à esquerda, dentro do campo (indica o que o campo é). */
  icon?: ReactNode
  /** Texto do campo sem nada escolhido (padrão: "Selecionar…"). */
  placeholder?: string
  /** Largura mínima da lista (padrão: 14rem); ex.: menor para horários. */
  popupMinWidth?: string
  /** Classes extras do botão do campo (ex.: espaço à direita para um botão por cima). */
  triggerClassName?: string
  /** Sem a setinha ▾ à direita. */
  hideChevron?: boolean
}

/** Minúsculas e sem acentos, para comparar textos na busca. */
const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('pt-BR')
    .trim()

function Dot({ color }: { color?: string }) {
  if (!color) return null
  return (
    <span
      className="size-3 shrink-0 rounded-full ring-1 ring-black/10"
      style={{ backgroundColor: color }}
      aria-hidden
    />
  )
}

/**
 * Select com busca, feito com o Combobox do Base UI (padrão "input dentro do popup"):
 * o botão mostra a opção atual; a lista abre com um campo de busca no topo.
 * Teclado: Enter/Espaço/↓ abrem, digitar filtra, ↑/↓ navegam, Enter escolhe, Esc fecha só a lista.
 *
 * A camada da lista é marcada com `data-floating-layer`, para que popovers em volta
 * (ex.: o da atividade) não a tratem como "clique fora".
 */
export function Select({
  id,
  label,
  value,
  options,
  onChange,
  searchPlaceholder = 'Buscar…',
  emptyMessage = 'Nada encontrado.',
  onCreate,
  createLabel = (q) => `Criar “${q}”`,
  labelClassName = 'label',
  icon,
  placeholder = 'Selecionar…',
  popupMinWidth = 'min-w-56',
  triggerClassName,
  hideChevron = false,
}: Props) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const trimmed = query.trim()
  const noMatches = trimmed !== '' && !options.some((o) => normalize(o.label).includes(normalize(trimmed)))
  const create = () => {
    if (!onCreate || !trimmed) return
    setOpen(false)
    setQuery('')
    onCreate(trimmed)
  }

  const items = useMemo(
    () => Combobox.createItems(options, { getValue: (o) => o.value, getLabel: (o) => o.label }),
    [options],
  )
  const byValue = useMemo(() => new Map(options.map((o) => [o.value, o])), [options])
  const selectedColor = byValue.get(value)?.color

  return (
    <Combobox.Root
      items={items}
      value={byValue.has(value) ? value : null}
      onValueChange={(v) => {
        if (typeof v === 'string') onChange(v)
      }}
      autoHighlight
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) setQuery('')
      }}
      inputValue={query}
      onInputValueChange={setQuery}
    >
      <Combobox.Label className={labelClassName}>{label}</Combobox.Label>
      <Combobox.Trigger
        id={id}
        className={cn('input flex cursor-pointer items-center gap-2 text-left', triggerClassName)}
      >
        {/* Com ícone: ele ocupa o lugar até haver uma opção com cor, que então mostra a bolinha ali. */}
        {icon && (
          <span aria-hidden className="-ml-0.5 grid size-4 shrink-0 place-items-center text-(--theme-text-400)">
            {selectedColor ? <Dot color={selectedColor} /> : icon}
          </span>
        )}
        <Combobox.Value placeholder={placeholder}>
          {(selected: string | null) => {
            const option = selected ? byValue.get(selected) : undefined
            return (
              <>
                {!icon && <Dot color={option?.color} />}
                <span className={cn('min-w-0 flex-1 truncate', !option && 'text-(--theme-text-400)')}>
                  {option?.label ?? placeholder}
                </span>
              </>
            )
          }}
        </Combobox.Value>
        {!hideChevron && (
          <Combobox.Icon className="shrink-0 text-(--theme-text-400)">
            <ChevronDown size={16} />
          </Combobox.Icon>
        )}
      </Combobox.Trigger>

      <Combobox.Portal>
        <Combobox.Positioner
          data-floating-layer
          className="z-70 outline-none"
          align="start"
          sideOffset={4}
          positionMethod="fixed"
          collisionPadding={8}
        >
          <Combobox.Popup
            aria-label={label}
            className={cn(
              'theme-neutral w-(--anchor-width) origin-(--transform-origin)',
              popupMinWidth,
              'overflow-hidden rounded-lg border border-(--theme-border) bg-white shadow-lg transition-[scale,opacity] duration-100 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0',
            )}
          >
            <div className="relative border-b border-(--theme-border-soft)">
              <Search
                size={14}
                className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-(--theme-text-400)"
                aria-hidden
              />
              <Combobox.Input
                placeholder={searchPlaceholder}
                onKeyDown={(e) => {
                  // Esc fecha só a lista (não deixa o evento chegar a popovers/modais em volta).
                  if (e.key === 'Escape') e.stopPropagation()
                  // Sem resultados: Enter cria a opção com o texto buscado.
                  if (e.key === 'Enter' && noMatches && onCreate) {
                    e.preventDefault()
                    create()
                  }
                }}
                className="h-9 w-full bg-transparent pr-2.5 pl-8 text-sm text-(--theme-text-900) outline-none placeholder:text-(--theme-text-400)"
              />
            </div>
            <Combobox.Empty>
              {onCreate && trimmed ? (
                <div className="p-1">
                  <button
                    type="button"
                    onClick={create}
                    className="flex w-full cursor-pointer items-center gap-2 rounded-md bg-slate-100 px-2 py-1.5 text-left text-sm text-(--theme-text-900) outline-none hover:bg-slate-200"
                  >
                    <Plus size={14} className="shrink-0" />
                    <span className="min-w-0 flex-1 truncate">{createLabel(trimmed)}</span>
                    <kbd className="shrink-0 font-sans text-xs text-(--theme-text-400)">Enter</kbd>
                  </button>
                </div>
              ) : (
                <div className="px-3 py-3 text-sm text-(--theme-text-500)">{emptyMessage}</div>
              )}
            </Combobox.Empty>
            <Combobox.List className="max-h-[min(16rem,var(--available-height))] overflow-y-auto overscroll-contain p-1 empty:p-0">
              {(option: SelectOption) => (
                <Combobox.Item
                  key={option.value}
                  value={option.value}
                  className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm text-(--theme-text-700) outline-none select-none data-highlighted:bg-slate-100 data-highlighted:text-(--theme-text-900) data-selected:font-medium"
                >
                  <Dot color={option.color} />
                  <span className="min-w-0 flex-1 truncate">{option.label}</span>
                  <Combobox.ItemIndicator className="shrink-0 text-(--theme-text-900)">
                    <Check size={14} />
                  </Combobox.ItemIndicator>
                </Combobox.Item>
              )}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  )
}
