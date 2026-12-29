import { useEffect, useRef } from 'react'
import { publishShare, unpublishShare } from '../data/shares'
import { buildSharedSchedule } from '../lib/share'
import type { AppData } from '../types'

/** Espera depois da última mudança antes de atualizar as cópias públicas. */
const PUBLISH_DELAY_MS = 1000

/**
 * Mantém as cópias públicas dos cronogramas compartilhados (com `shareId`) iguais aos dados: grava as que mudaram (um
 * segundo depois da última mudança) e apaga as que deixaram de existir — compartilhamento encerrado, cronograma
 * excluído ou desfeito com Ctrl+Z (refazer publica de novo, com o mesmo link). Só com login (`uid`) e com os dados da
 * conta carregados.
 */
export function useSharePublisher(data: AppData, uid: string | null, loaded: boolean) {
  /** O que já foi publicado nesta sessão: shareId → cópia (em JSON, para comparar). */
  const published = useRef(new Map<string, string>())

  useEffect(() => {
    if (!uid || !loaded) return
    const timer = setTimeout(() => {
      const current = new Map<string, string>()
      for (const schedule of data.schedules) {
        if (!schedule.shareId) continue
        const shared = buildSharedSchedule(data, schedule.id, uid)
        if (shared) current.set(schedule.shareId, JSON.stringify(shared))
      }
      for (const [shareId, json] of current) {
        if (published.current.get(shareId) === json) continue
        published.current.set(shareId, json)
        publishShare(shareId, JSON.parse(json)).catch((error) => {
          published.current.delete(shareId) // tenta de novo na próxima mudança
          console.error('Falha ao publicar o cronograma compartilhado.', error)
        })
      }
      for (const shareId of [...published.current.keys()]) {
        if (current.has(shareId)) continue
        published.current.delete(shareId)
        unpublishShare(shareId).catch((error) => console.error('Falha ao encerrar o compartilhamento.', error))
      }
    }, PUBLISH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [data, uid, loaded])

  // Outra conta (ou sair): esquece o que foi publicado (as cópias continuam valendo; quem as apaga é o dono).
  useEffect(() => () => published.current.clear(), [uid])
}
