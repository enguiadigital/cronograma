import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  // Servido em https://enguiadigital.github.io/cronograma/
  base: process.env.NODE_ENV === 'production' ? '/cronograma/' : '/',
  plugins: [react(), tailwindcss()],
  // `@/…` = `src/…` (usado pelos componentes de src/components/ui, copiados do baseui-cn).
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
})
