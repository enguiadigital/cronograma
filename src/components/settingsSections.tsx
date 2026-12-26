import { Palette, Tags } from 'lucide-react'
import type { ReactNode } from 'react'

export type SettingsSection = 'theme' | 'categories'

/** Seções das configurações (modal no desktop, página no celular). */
export const SETTINGS_SECTIONS: { id: SettingsSection; label: string; icon: ReactNode }[] = [
  { id: 'theme', label: 'Tema', icon: <Palette size={16} /> },
  { id: 'categories', label: 'Categorias', icon: <Tags size={16} /> },
]
