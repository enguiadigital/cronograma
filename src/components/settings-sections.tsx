import { CircleUserRound, Tags } from 'lucide-react'
import type { ReactNode } from 'react'

export type SettingsSection = 'account' | 'categories'

/** Seções das configurações (modal no desktop, página no celular): Conta (com o tema) e Categorias. */
export const SETTINGS_SECTIONS: { id: SettingsSection; label: string; icon: ReactNode }[] = [
  { id: 'account', label: 'Conta', icon: <CircleUserRound size={16} /> },
  { id: 'categories', label: 'Categorias', icon: <Tags size={16} /> },
]
