import { Check, Copy, Link2, Link2Off } from 'lucide-react'
import { useState } from 'react'
import { shareUrl } from '../lib/share'
import { Modal } from './modal'

type Props = {
  /** Aberto (false = animando a saída; ao terminar, `onClosed`). */
  open?: boolean
  onClosed?: () => void
  scheduleName: string
  /** Id da cópia pública, se já estiver compartilhado. */
  shareId: string | undefined
  /** Cria o link (publica a cópia pública e só então resolve). */
  onShare: () => Promise<void>
  /** Para de compartilhar (o link deixa de funcionar). */
  onStop: () => Promise<void>
  onClose: () => void
}

/**
 * "Compartilhar" (menu do cronograma): cria um link que qualquer pessoa pode abrir, sem login, para ver o cronograma
 * (cenário principal) e os agendamentos dele, só para leitura e sempre atualizados. Compartilhado: o link, "Copiar link"
 * e "Parar de compartilhar".
 */
export function ShareDialog({ open = true, onClosed, scheduleName, shareId, onShare, onStop, onClose }: Props) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const link = shareId ? shareUrl(shareId) : null

  const run = (action: () => Promise<void>, failure: string) => {
    setBusy(true)
    setError(null)
    action()
      .catch((e) => {
        console.error(failure, e)
        setError(failure)
      })
      .finally(() => setBusy(false))
  }
  const copy = () => {
    if (!link) return
    void navigator.clipboard.writeText(link).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }

  return (
    <Modal
      open={open}
      onClosed={onClosed}
      title={`Compartilhar “${scheduleName}”`}
      onClose={onClose}
      // Sem o espaço em cima: o texto fica logo abaixo do título.
      bodyClassName="min-h-0 flex-1 overflow-y-auto px-6 pb-4"
    >
      {link ? (
        <div className="space-y-4">
          <p className="text-sm text-(--theme-text-600)">
            Qualquer pessoa na Internet com o link pode ver o cronograma e os agendamentos
          </p>
          <div className="flex items-center gap-2">
            <input
              readOnly
              value={link}
              aria-label="Link do cronograma"
              onFocus={(e) => e.currentTarget.select()}
              className="input min-w-0 flex-1 text-sm"
            />
            <button type="button" onClick={copy} className="btn btn-primary shrink-0">
              {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? 'Copiado' : 'Copiar link'}
            </button>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => run(onStop, 'Não foi possível parar de compartilhar. Tente de novo.')}
            className="btn btn-ghost btn-sm -ml-3 text-red-600 hover:text-red-700"
          >
            <Link2Off size={15} /> Parar de compartilhar
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-(--theme-text-600)">
            Crie um link para qualquer pessoa ver o cronograma e os agendamentos.
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => run(onShare, 'Não foi possível criar o link. Tente de novo.')}
            className="btn btn-primary"
          >
            <Link2 size={16} /> {busy ? 'Criando…' : 'Criar link'}
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {error}
        </p>
      )}
    </Modal>
  )
}
