import { Check } from 'lucide-react'
import { useRef, useState } from 'react'
import { cn } from '../lib/misc'

/**
 * Campo do nome ao renomear um cenário (na aba dele, no rodapé da grade): a largura acompanha o texto; Enter, sair do
 * campo ou o botão ✓ logo depois dele (opcional) salvam; Esc cancela. Nome vazio não muda nada. Também no nome do cronograma,
 * no header da tela dele.
 */
export function ScenarioRenameField({
  initial,
  onDone,
  className,
  confirmClassName,
  label = 'Nome do cenário',
}: {
  initial: string
  onDone: (name: string | null) => void
  className?: string
  /** Classes do botão ✓ (aplicar o nome); sem elas, sem o botão (ex.: no nome do cronograma). */
  confirmClassName?: string
  /** Nome acessível do campo. */
  label?: string
}) {
  const [name, setName] = useState(initial)
  /** Já terminou (Enter, Esc ou saiu do campo): o blur de quando o campo some não conta de novo. */
  const doneRef = useRef(false)
  const finish = (value: string | null) => {
    if (doneRef.current) return
    doneRef.current = true
    onDone(value)
  }
  return (
    <>
      <input
        // eslint-disable-next-line jsx-a11y/no-autofocus -- o campo aparece ao escolher "Renomear"
        autoFocus
        value={name}
        aria-label={label}
        onChange={(e) => setName(e.target.value)}
        onFocus={(e) => e.currentTarget.select()}
        onBlur={() => finish(name.trim() || null)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') finish(name.trim() || null)
          if (e.key === 'Escape') {
            e.stopPropagation()
            finish(null)
          }
        }}
        // `field-sizing: content` acompanha o texto; `size` é o mesmo, para navegadores sem ele.
        size={Math.max(name.length, 4)}
        className={cn('input field-sizing-content min-w-0 rounded-md bg-white px-2', className)}
      />
      {confirmClassName && (
        <button
          type="button"
          aria-label="Aplicar o nome"
          title="Aplicar o nome"
          // Sem tirar o foco do campo (o blur salvaria antes do clique): o clique é que aplica.
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => finish(name.trim() || null)}
          className={confirmClassName}
        >
          <Check size={14} strokeWidth={2.5} />
        </button>
      )}
    </>
  )
}
