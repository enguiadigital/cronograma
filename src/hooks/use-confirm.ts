import { createContext, useContext } from 'react'
import type { ReactNode } from 'react'

export type ConfirmOptions = {
  title: string
  /** Texto explicando o que vai acontecer. */
  message: ReactNode
  /** Texto do botão de confirmar (padrão: "Confirmar"). */
  confirmLabel?: string
  /** Texto do botão de cancelar (padrão: "Cancelar"). */
  cancelLabel?: string
  /** Ação destrutiva (excluir): botão de confirmar em vermelho e o foco começa em "Cancelar". */
  danger?: boolean
}

/** Pede uma confirmação; resolve `true` se o usuário confirmar, `false` se cancelar (botão, Esc ou clique fora). */
export type Confirm = (options: ConfirmOptions) => Promise<boolean>

export const ConfirmContext = createContext<Confirm | null>(null)

/**
 * Pede confirmações com o diálogo do app (`ConfirmDialog`, no lugar do `confirm()` nativo do navegador):
 * `if (!(await confirm({ title, message, danger: true }))) return`.
 */
export function useConfirm(): Confirm {
  const confirm = useContext(ConfirmContext)
  if (!confirm) throw new Error('useConfirm precisa estar dentro de <ConfirmProvider>.')
  return confirm
}
