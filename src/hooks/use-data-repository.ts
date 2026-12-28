import { useMemo } from 'react'
import { createFirestoreRepository } from '../data/firestore-repository'
import { clearLocalData, scheduleRepository } from '../data/schedule-repository'
import type { ScheduleRepository } from '../data/schedule-repository'
import { useAuth } from './use-auth'

/**
 * Onde ficam os dados: com login do Google, no Firestore da conta; sem o Firebase configurado, no localStorage deste
 * navegador. `null` enquanto o login é verificado e sem login (o app não abre sem ele). No primeiro acesso de uma
 * conta, os dados que já estavam neste navegador sobem para ela e a cópia local é apagada.
 */
export function useDataRepository(): ScheduleRepository | null {
  const auth = useAuth()
  const uid = auth.status === 'signed-in' ? auth.user.uid : null
  // Sem login (com o Firebase configurado), nenhum: o app não abre (só a landing).
  const none = auth.status === 'loading' || auth.status === 'signed-out'
  return useMemo(() => {
    if (none) return null
    if (uid) return createFirestoreRepository(uid, { migrateFrom: scheduleRepository, onMigrated: clearLocalData })
    return scheduleRepository
  }, [none, uid])
}
