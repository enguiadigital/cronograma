import { Check } from 'lucide-react'
import { useRef, useState } from 'react'
import { cn } from '../lib/misc'

/**
 * Campo do nome ao renomear uma versão: Enter ou sair do campo salva; Esc cancela. Nome vazio não muda nada.
 * Com `confirmClassName`, um botão ✓ logo depois do campo também aplica o nome.
 */
export function VersionRenameField({
  initial,
  onDone,
  className,
  fitContent = false,
  confirmClassName,
}: {
  initial: string
  onDone: (name: string | null) => void
  className?: string
  /** A largura acompanha o texto (ex.: na aba da versão), em vez de ocupar o espaço todo. */
  fitContent?: boolean
  /** Mostra o botão ✓ (aplicar o nome) depois do campo, com estas classes. */
  confirmClassName?: string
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
        aria-label="Nome da versão"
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
        size={fitContent ? Math.max(name.length, 4) : undefined}
        className={cn('input min-w-0 rounded-md bg-white px-2', fitContent && 'field-sizing-content', className)}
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
