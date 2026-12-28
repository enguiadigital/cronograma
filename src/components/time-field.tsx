import { Autocomplete } from '@base-ui/react/autocomplete'
import { ChevronDown } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { cn } from '../lib/misc'
import { SUGGESTION_STEP, formatMinutes, parseTimeInput, timeMatches, timeSuggestions } from '../lib/time'

type Props = {
  id?: string
  /** Nome do campo (para leitores de tela). */
  label: string
  /** Ícone à esquerda, dentro do campo. */
  icon?: ReactNode
  /** Horário em minutos do dia. */
  value: number
  onChange: (minutes: number) => void
  /** Menor e maior horário aceitos (inclusive), em minutos; as sugestões ficam entre eles. */
  min: number
  max: number
  /** Passo das sugestões, em minutos (padrão: 15). */
  step?: number
  /**
   * Arredonda o horário confirmado para um múltiplo destes minutos (ex.: 30 no período da grade, que só tem linhas de
   * 30 min). Sem ele, vale o horário digitado.
   */
  snap?: number
}

/**
 * Campo de hora do app (agendamentos, atividades e período da grade), feito com o Autocomplete do Base UI: aceita
 * qualquer horário digitado ("9", "930", "9:30", "9h30"…) e, ao mesmo tempo, o texto filtra as sugestões (de `step` em
 * `step` minutos) da lista, que abre ao clicar, ao digitar ou na setinha. Escolher uma sugestão, Enter ou sair do campo
 * confirma (arredondado para `snap`, se houver); um horário inválido ou fora de `min`–`max` volta ao anterior. Esc fecha
 * só a lista.
 *
 * A camada da lista é marcada com `data-floating-layer`, para que popovers em volta não a tratem como "clique fora".
 */
export function TimeField({ id, label, icon, value, onChange, min, max, step = SUGGESTION_STEP, snap }: Props) {
  const [text, setText] = useState(() => formatMinutes(value))
  const [open, setOpen] = useState(false)
  const highlighted = useRef<string | undefined>(undefined)
  const listRef = useRef<HTMLDivElement>(null)
  const current = formatMinutes(value)

  // Horário mudado por fora (ex.: o fim acompanhando o início): o campo mostra o novo.
  const [shown, setShown] = useState(value)
  if (value !== shown) {
    setShown(value)
    setText(formatMinutes(value))
  }

  const suggestions = useMemo(() => timeSuggestions(min, max, step).map(formatMinutes), [min, max, step])
  // Sem nada digitado (o texto é o horário atual), a lista mostra todas; digitando, só as que combinam.
  const filtered = useMemo(
    () => (text === current ? suggestions : suggestions.filter((s) => timeMatches(text, parseLabel(s)))),
    [text, current, suggestions],
  )

  const commit = (raw: string) => {
    const parsed = parseTimeInput(raw)
    const minutes = parsed !== null && snap ? Math.round(parsed / snap) * snap : parsed
    if (minutes !== null && minutes >= min && minutes <= max) {
      setText(formatMinutes(minutes))
      if (minutes !== value) onChange(minutes)
    } else setText(current)
  }

  // Ao abrir sem filtro, a lista rola até o horário atual (ou o mais próximo depois dele).
  useEffect(() => {
    if (!open || text !== current) return
    const frame = requestAnimationFrame(() => {
      const near = suggestions.find((s) => parseLabel(s) >= value) ?? suggestions.at(-1)
      listRef.current?.querySelector(`[data-time="${near}"]`)?.scrollIntoView({ block: 'center' })
    })
    return () => cancelAnimationFrame(frame)
    // Só ao abrir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  return (
    <Autocomplete.Root
      items={suggestions}
      filteredItems={filtered}
      value={text}
      onValueChange={(next, details) => {
        setText(next)
        if (details.reason === 'item-press') commit(next)
      }}
      open={open}
      onOpenChange={setOpen}
      openOnInputClick
      onItemHighlighted={(item) => (highlighted.current = item)}
    >
      <div className="relative">
        {icon && (
          <span
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-0.5 grid size-4 -translate-y-1/2 place-items-center text-(--theme-text-400)"
          >
            {icon}
          </span>
        )}
        <Autocomplete.Input
          id={id}
          aria-label={label}
          inputMode="numeric"
          autoComplete="off"
          className={cn('input pr-7 tabular-nums', !!icon && 'pl-7!')}
          onBlur={() => {
            commit(text)
            setOpen(false)
          }}
          onFocus={(e) => e.currentTarget.select()}
          onKeyDown={(e) => {
            // Esc fecha só a lista (não deixa o evento chegar a popovers/modais em volta).
            if (e.key === 'Escape') e.stopPropagation()
            // Enter sem sugestão destacada: confirma o que foi digitado (e não envia o formulário em volta).
            if (e.key === 'Enter' && !(open && highlighted.current)) {
              e.preventDefault()
              e.stopPropagation()
              commit(text)
              setOpen(false)
            }
          }}
        />
        <Autocomplete.Trigger
          aria-label={`Sugestões de ${label.toLowerCase()}`}
          tabIndex={-1}
          className="absolute top-1/2 right-0 grid size-7 -translate-y-1/2 cursor-pointer place-items-center text-(--theme-text-400) outline-none"
        >
          <ChevronDown size={16} />
        </Autocomplete.Trigger>
      </div>

      <Autocomplete.Portal>
        <Autocomplete.Positioner
          data-floating-layer
          className="z-70 outline-none"
          align="start"
          sideOffset={4}
          positionMethod="fixed"
          collisionPadding={8}
        >
          <Autocomplete.Popup
            aria-label={label}
            className="theme-neutral w-(--anchor-width) min-w-32 origin-(--transform-origin) overflow-hidden rounded-lg border border-(--theme-border) bg-white shadow-lg transition-[scale,opacity] duration-100 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0"
          >
            <Autocomplete.Empty>
              <div className="px-3 py-2.5 text-sm text-(--theme-text-500)">
                Nenhuma sugestão. Enter usa o horário digitado.
              </div>
            </Autocomplete.Empty>
            <Autocomplete.List
              ref={listRef}
              className="max-h-[min(16rem,var(--available-height))] overflow-y-auto overscroll-contain p-1 empty:p-0"
            >
              {(item: string) => (
                <Autocomplete.Item
                  key={item}
                  value={item}
                  data-time={item}
                  className={cn(
                    'flex cursor-pointer items-center rounded-md px-2 py-1.5 text-sm text-(--theme-text-700) tabular-nums outline-none select-none data-highlighted:bg-slate-100 data-highlighted:text-(--theme-text-900)',
                    item === current && 'font-medium text-(--theme-text-900)',
                  )}
                >
                  {item}
                </Autocomplete.Item>
              )}
            </Autocomplete.List>
          </Autocomplete.Popup>
        </Autocomplete.Positioner>
      </Autocomplete.Portal>
    </Autocomplete.Root>
  )
}

/** "09:30" → 570. */
const parseLabel = (label: string) => parseTimeInput(label) ?? 0
