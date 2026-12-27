import { Popover } from '@base-ui/react/popover'
import { ChevronDown } from 'lucide-react'
import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { formatDateLong, formatDateNumeric, fromISODate, parseDateInput, toISODate } from '../lib/dates'
import { cn } from '../lib/misc'
import { DatePicker } from './ui/date-picker'

type Props = {
  id?: string
  /** Nome do campo (para leitores de tela). */
  label: string
  /** Ícone à esquerda, dentro do campo. */
  icon?: ReactNode
  /** Data (AAAA-MM-DD). */
  value: string
  onChange: (date: string) => void
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/**
 * Campo de data do app, no mesmo visual dos outros campos (linha embaixo, ícone à esquerda e setinha à direita, como o
 * de hora). Fora de foco, mostra a data por extenso; em foco, vira "DD/MM/AAAA" para digitar (aceita também "24/12",
 * "2412", "hoje", "amanhã"…: ver `parseDateInput`). Enter ou sair do campo confirma; uma data inválida volta à anterior.
 * Clicar no campo, a setinha ou ↓ abrem o calendário (o mesmo do período da agenda, com a semana começando na segunda),
 * que acompanha o que é digitado; escolher um dia aplica e fecha. Esc fecha só o calendário.
 *
 * A camada do calendário é marcada com `data-floating-layer`, para que popovers em volta não a tratem como "clique fora".
 */
export function DateField({ id, label, icon, value, onChange }: Props) {
  const [open, setOpen] = useState(false)
  /** Texto digitado (em foco); `null` fora de foco, quando o campo mostra a data por extenso. */
  const [text, setText] = useState<string | null>(null)
  /** Mês mostrado no calendário (acompanha a data digitada). */
  const [month, setMonth] = useState(() => fromISODate(value))
  const wrapperRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  /** Data do que foi digitado (se for válida), para o calendário mostrar enquanto se digita. */
  const typed = text === null ? null : parseDateInput(text, value)
  const shown = typed ?? value

  const openCalendar = () => {
    setMonth(fromISODate(shown))
    setOpen(true)
  }
  const commit = () => {
    if (text === null) return
    const parsed = parseDateInput(text, value)
    if (parsed && parsed !== value) onChange(parsed)
    setText(formatDateNumeric(parsed ?? value))
  }

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next, details) => {
        // Cliques no próprio campo (texto e setinha) são tratados por eles.
        if (!next && wrapperRef.current?.contains(details.event?.target as Node | null)) return
        setOpen(next)
      }}
    >
      <div ref={wrapperRef} className="relative">
        {icon && (
          <span
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-0.5 grid size-4 -translate-y-1/2 place-items-center text-(--theme-text-400)"
          >
            {icon}
          </span>
        )}
        <input
          ref={inputRef}
          id={id}
          aria-label={label}
          aria-haspopup="dialog"
          aria-expanded={open}
          autoComplete="off"
          placeholder="DD/MM/AAAA"
          data-popup-open={open ? '' : undefined}
          className={cn('input pr-7', !!icon && 'pl-7!')}
          value={text ?? capitalize(formatDateLong(value))}
          onFocus={(e) => {
            setText(formatDateNumeric(value))
            const input = e.currentTarget
            requestAnimationFrame(() => input.select())
          }}
          onChange={(e) => {
            setText(e.target.value)
            const parsed = parseDateInput(e.target.value, value)
            if (parsed) setMonth(fromISODate(parsed))
          }}
          onBlur={(e) => {
            commit()
            // Indo para o calendário, continua "digitando"; senão (Tab, clique fora), volta à data por extenso e fecha o
            // calendário.
            if (!e.relatedTarget?.closest('[data-floating-layer]')) {
              setText(null)
              setOpen(false)
            }
          }}
          onClick={() => !open && openCalendar()}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' && !open) {
              e.preventDefault()
              openCalendar()
            }
            // Esc fecha só o calendário (não o popover/modal em volta).
            if (e.key === 'Escape' && open) {
              e.stopPropagation()
              setOpen(false)
            }
            // Enter confirma o que foi digitado (e não envia o formulário em volta).
            if (e.key === 'Enter') {
              e.preventDefault()
              e.stopPropagation()
              commit()
              setOpen(false)
            }
          }}
        />
        <button
          type="button"
          tabIndex={-1}
          aria-label={
            open ? `Fechar o calendário de ${label.toLowerCase()}` : `Abrir o calendário de ${label.toLowerCase()}`
          }
          onClick={() => (open ? setOpen(false) : openCalendar())}
          className="absolute top-1/2 right-0 grid size-7 -translate-y-1/2 cursor-pointer place-items-center text-(--theme-text-400) outline-none"
        >
          <ChevronDown size={16} />
        </button>
      </div>
      <Popover.Portal>
        <Popover.Positioner
          data-floating-layer
          anchor={wrapperRef}
          className="z-70 outline-none"
          align="start"
          sideOffset={4}
          positionMethod="fixed"
          collisionPadding={8}
        >
          {/* `rdp-popover`: o calendário perde a própria moldura (borda e sombra) dentro do painel. O foco fica no campo. */}
          <Popover.Popup
            aria-label={label}
            initialFocus={false}
            finalFocus={false}
            className="theme-neutral rdp-popover origin-(--transform-origin) overflow-hidden rounded-xl border border-(--theme-border) bg-white shadow-lg outline-none transition-[scale,opacity] duration-100 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0"
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation()
                setOpen(false)
                inputRef.current?.focus()
              }
            }}
          >
            <DatePicker
              value={fromISODate(shown)}
              month={month}
              onMonthChange={setMonth}
              onValueChange={(date) => {
                if (date) {
                  const iso = toISODate(date)
                  if (iso !== value) onChange(iso)
                  setText(null)
                }
                setOpen(false)
              }}
              size="sm"
              calendarProps={{ weekStartsOn: 1 }}
            />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}
