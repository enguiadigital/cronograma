import type { Auth } from 'firebase/auth'
import type { Firestore } from 'firebase/firestore'

/**
 * Configuração do Firebase (projeto web), lida das variáveis de ambiente do Vite (`.env.local` no desenvolvimento;
 * variáveis do repositório no deploy). Esses valores identificam o projeto e não são secretos: quem protege os dados
 * são as regras do Firestore (`firestore.rules`).
 */
const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

/** Firebase configurado: o app oferece o login do Google e, com login, guarda os dados no Firestore. */
export const firebaseEnabled = Object.values(config).every((v) => typeof v === 'string' && v.length > 0)

export type FirebaseServices = { auth: Auth; db: Firestore }

let services: Promise<FirebaseServices> | null = null

/**
 * Autenticação e Firestore, iniciados na primeira chamada. O SDK é carregado sob demanda (`import()`): sem o Firebase
 * configurado, ele nem é baixado. O Firestore usa o cache persistente (IndexedDB, várias abas): os dados abrem
 * offline e as gravações feitas sem conexão sobem quando ela volta.
 */
export function firebaseServices(): Promise<FirebaseServices> {
  if (!firebaseEnabled) return Promise.reject(new Error('Firebase não configurado.'))
  services ??= Promise.all([import('firebase/app'), import('firebase/auth'), import('firebase/firestore')]).then(
    ([{ initializeApp }, { getAuth }, { initializeFirestore, persistentLocalCache, persistentMultipleTabManager }]) => {
      const app = initializeApp(config)
      return {
        auth: getAuth(app),
        db: initializeFirestore(app, {
          localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
        }),
      }
    },
  )
  return services
}
