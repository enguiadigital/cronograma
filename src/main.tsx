import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { RouterProvider } from '@tanstack/react-router'
import { MotionConfig } from 'motion/react'
import { router } from './router'
import { ConfirmProvider } from './components/confirm-dialog'

// O Safari do iOS ignora `user-scalable=no` no gesto de pinça: bloqueia o zoom por gesto diretamente.
for (const type of ['gesturestart', 'gesturechange', 'gestureend']) {
  document.addEventListener(type, (e) => e.preventDefault(), { passive: false })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* Com "reduzir movimento" no sistema, as animações do Motion ficam só no fade (sem mover, girar ou escalar). */}
    <MotionConfig reducedMotion="user">
      <ConfirmProvider>
        <RouterProvider router={router} />
      </ConfirmProvider>
    </MotionConfig>
  </StrictMode>,
)
