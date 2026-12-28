import { useSyncExternalStore } from 'react'
import { firebaseEnabled, firebaseServices } from '../data/firebase'
import { flushPendingSaves } from '../data/firestore-repository'

export type AuthUser = { uid: string; name: string | null; email: string | null; photoURL: string | null }

/**
 * Estado da conta: `disabled` (Firebase não configurado: só localStorage), `loading` (verificando se já há login),
 * `signed-out` ou `signed-in` (com o usuário).
 */
export type AuthState =
  { status: 'disabled' } | { status: 'loading' } | { status: 'signed-out' } | { status: 'signed-in'; user: AuthUser }

let state: AuthState = firebaseEnabled ? { status: 'loading' } : { status: 'disabled' }
const listeners = new Set<() => void>()
const set = (next: AuthState) => {
  state = next
  listeners.forEach((l) => l())
}

// O Firebase avisa quando o login muda (também ao abrir, com a sessão guardada no navegador).
if (firebaseEnabled) {
  firebaseServices()
    .then(async ({ auth }) => {
      const { onAuthStateChanged } = await import('firebase/auth')
      onAuthStateChanged(auth, (u) =>
        set(
          u
            ? { status: 'signed-in', user: { uid: u.uid, name: u.displayName, email: u.email, photoURL: u.photoURL } }
            : { status: 'signed-out' },
        ),
      )
    })
    .catch((error) => {
      console.error('Falha ao iniciar o login.', error)
      set({ status: 'signed-out' })
    })
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Estado da conta (o mesmo em todo o app). */
export function useAuth(): AuthState {
  return useSyncExternalStore(subscribe, () => state)
}

/** Entrar com a conta do Google (janela do Google). Devolve se entrou; fechar a janela sem entrar não é erro. */
export async function signInWithGoogle(): Promise<boolean> {
  const { auth } = await firebaseServices()
  const { GoogleAuthProvider, signInWithPopup } = await import('firebase/auth')
  try {
    await signInWithPopup(auth, new GoogleAuthProvider())
    return true
  } catch (error) {
    const code = (error as { code?: string }).code
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return false
    throw error
  }
}

/** Sair da conta (antes, grava o que estiver esperando). */
export async function signOutOfGoogle() {
  await flushPendingSaves()
  const { auth } = await firebaseServices()
  const { signOut } = await import('firebase/auth')
  await signOut(auth)
}
