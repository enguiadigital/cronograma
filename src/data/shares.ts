import type { SharedSchedule, SharedScheduleDoc } from '../lib/share'
import { parseSharedSchedule } from '../lib/share'
import { firebaseServices } from './firebase'

/** Grava (cria ou atualiza) a cópia pública de um cronograma compartilhado. */
export async function publishShare(shareId: string, shared: SharedScheduleDoc) {
  const { db } = await firebaseServices()
  const { doc, serverTimestamp, setDoc } = await import('firebase/firestore')
  await setDoc(doc(db, 'shares', shareId), { ...shared, updatedAt: serverTimestamp() })
}

/** Apaga a cópia pública: o link deixa de funcionar. */
export async function unpublishShare(shareId: string) {
  const { db } = await firebaseServices()
  const { deleteDoc, doc } = await import('firebase/firestore')
  await deleteDoc(doc(db, 'shares', shareId))
}

/**
 * Lê a cópia pública (página do link, sem login). `null`: não existe (link errado ou compartilhamento encerrado). Lê
 * do servidor, para não mostrar uma cópia velha do cache.
 */
export async function loadShare(shareId: string): Promise<SharedSchedule | null> {
  const { db } = await firebaseServices()
  const { doc, getDocFromServer } = await import('firebase/firestore')
  const snapshot = await getDocFromServer(doc(db, 'shares', shareId))
  return snapshot.exists() ? parseSharedSchedule(snapshot.data()) : null
}
