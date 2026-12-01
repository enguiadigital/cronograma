import { useState } from 'react'

type Props = {
  value: string
  onSave: (value: string) => void
  /** Rótulo acessível do campo, ex.: "Nome do cronograma". */
  label: string
  /** Já começa em modo de edição (ex.: logo após criar um cronograma). */
  startEditing?: boolean
  /** Chamado quando a edição termina (salvando ou cancelando). */
  onEditEnd?: () => void
}

/**
 * Título que vira um campo de texto ao ser clicado.
 * Enter ou clicar fora salva; Esc cancela. Valores vazios são descartados.
 */
export function EditableTitle({ value, onSave, label, startEditing = false, onEditEnd }: Props) {
  const [draft, setDraft] = useState<string | null>(startEditing ? value : null)
  // Mesma caixa no título e no campo (texto centralizado nos dois): ao editar, o nome não sai do lugar.
  const className =
    'min-w-0 rounded-md px-1.5 py-0.5 text-center text-base font-semibold sm:text-lg text-(--theme-text-900) print:text-2xl'

  if (draft === null) {
    return (
      <h2 className="min-w-0">
        <button
          type="button"
          onClick={() => setDraft(value)}
          className={`${className} block max-w-full cursor-text truncate outline-none hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-slate-400 print:hover:bg-transparent`}
          title="Clique para renomear"
        >
          {value}
        </button>
      </h2>
    )
  }

  const commit = () => {
    const next = draft.trim()
    if (next && next !== value) onSave(next)
    setDraft(null)
    onEditEnd?.()
  }

  return (
    <input
      autoFocus
      aria-label={label}
      value={draft}
      maxLength={80}
      onChange={(e) => setDraft(e.target.value)}
      onFocus={(e) => e.target.select()}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
        else if (e.key === 'Escape') {
          e.stopPropagation()
          setDraft(null)
          onEditEnd?.()
        }
      }}
      // Sutil: só um fundo claro, sem borda; a largura acompanha o texto (mínimo de 8 caracteres).
      className={`${className} field-sizing-content max-w-full min-w-[8ch] bg-slate-900/5 outline-none`}
    />
  )
}
