import { parseAppData } from '../lib/validation'
import { COLLECTIONS, appDataFromDocuments, diffAppData } from '../lib/sync'
import type { CollectionName } from '../lib/sync'
import type { AppData } from '../types'
import { createEmptyData } from './defaults'
import { firebaseServices } from './firebase'
import type { ScheduleRepository } from './schedule-repository'

/** Espera depois da última mudança antes de gravar (um arraste ou uma digitação viram uma gravação só). */
const SAVE_DELAY_MS = 400
/** Limite de operações de um lote do Firestore (500), com folga. */
const BATCH_SIZE = 450

/** Gravações pendentes de todos os repositórios abertos (gravadas na hora antes de sair da conta ou da página). */
const pendingFlushes = new Set<() => Promise<void>>()

/** Grava na hora o que estiver esperando o atraso (antes de sair da conta). */
export async function flushPendingSaves() {
  await Promise.all([...pendingFlushes].map((flush) => flush()))
}

if (typeof window !== 'undefined') window.addEventListener('pagehide', () => void flushPendingSaves())

type Options = {
  /**
   * Primeiro acesso da conta (nada no Firestore ainda): os dados deste navegador sobem para a conta. Depois de
   * gravados, `onMigrated` é chamado (ex.: para apagar a cópia local, que passa a viver na conta).
   */
  migrateFrom?: ScheduleRepository
  onMigrated?: () => void
}

/**
 * Repositório no Firestore, por usuário: `users/{uid}` (marca que a conta já foi criada) e, embaixo dele, uma coleção
 * para cada lista do `AppData` (`schedules`, `categories`, `activities`, `appointments`), um documento por item.
 * Salvar compara com o que já foi gravado e grava só os documentos novos, mudados ou excluídos (em lotes).
 */
export function createFirestoreRepository(uid: string, { migrateFrom, onMigrated }: Options = {}): ScheduleRepository {
  /** O que já está no banco (base da comparação ao salvar). */
  let stored: AppData | null = null
  /** O último estado pedido para salvar, ainda não gravado. */
  let pending: AppData | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  /** Gravação em andamento (as seguintes esperam por ela, para comparar com o que ela gravou). */
  let writing: Promise<void> = Promise.resolve()

  async function write(next: AppData) {
    const { db } = await firebaseServices()
    const { doc, writeBatch } = await import('firebase/firestore')
    const writes = diffAppData(stored, next)
    for (let i = 0; i < writes.length; i += BATCH_SIZE) {
      const batch = writeBatch(db)
      for (const w of writes.slice(i, i + BATCH_SIZE)) {
        const ref = doc(db, 'users', uid, w.collection, w.id)
        if (w.data) batch.set(ref, w.data)
        else batch.delete(ref)
      }
      await batch.commit()
    }
    stored = next
  }

  function flush(): Promise<void> {
    clearTimeout(timer)
    pendingFlushes.delete(flush)
    const next = pending
    pending = null
    // (Depois de uma falha, a próxima gravação ainda acontece: ela compara com o último estado gravado com sucesso.)
    if (next) writing = writing.catch(() => {}).then(() => write(next))
    return writing
  }

  async function read(): Promise<AppData> {
    const { db } = await firebaseServices()
    const { collection, doc, getDoc, getDocs, setDoc, serverTimestamp } = await import('firebase/firestore')
    const userRef = doc(db, 'users', uid)
    const account = await getDoc(userRef)
    if (!account.exists()) {
      // Conta nova: os dados deste navegador (se houver) sobem para ela.
      const local = migrateFrom ? await migrateFrom.load() : null
      if (local) await write(local)
      await setDoc(userRef, { createdAt: serverTimestamp() })
      if (local) onMigrated?.()
      return stored ?? createEmptyData()
    }
    const lists = await Promise.all(
      COLLECTIONS.map((name) => getDocs(collection(db, 'users', uid, name)).then((s) => s.docs.map((d) => d.data()))),
    )
    const docs = Object.fromEntries(COLLECTIONS.map((name, i) => [name, lists[i]])) as Record<
      CollectionName,
      Record<string, unknown>[]
    >
    const data = parseAppData(appDataFromDocuments(docs))
    stored = data
    return data
  }

  /** Leitura única: chamadas ao mesmo tempo esperam a mesma (a migração do primeiro login roda uma vez só). */
  let loading: Promise<AppData> | null = null

  return {
    load() {
      // Depois de uma falha, a próxima chamada ("Tentar de novo") lê de novo.
      loading ??= read().catch((error) => {
        loading = null
        throw error
      })
      return loading
    },
    save(data) {
      pending = data
      clearTimeout(timer)
      timer = setTimeout(
        () => void flush().catch((e) => console.error('Falha ao salvar no Firestore.', e)),
        SAVE_DELAY_MS,
      )
      pendingFlushes.add(flush)
      return Promise.resolve()
    },
  }
}
