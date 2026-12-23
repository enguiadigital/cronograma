import { useEffect } from 'react'
import type { AppointmentFormProps } from '../hooks/useAppointmentForm'
import { useAppointmentForm } from '../hooks/useAppointmentForm'

/**
 * Novo agendamento avulso num painel à direita da lista da agenda (como o "Resumo" ao lado da grade): cabeçalho com o
 * título, os campos e, embaixo deles, Cancelar e Agendar. Abre com o título focado; Esc fecha.
 */
export function AppointmentPanel(props: AppointmentFormProps) {
  const { label, titleRef, fields, footer } = useAppointmentForm(props)
  useEffect(() => {
    // Sem rolar: durante a animação de abertura o campo ainda está fora da área visível, e o navegador rolaria a página
    // para mostrá-lo (a tela dava um pulo).
    titleRef.current?.focus({ preventScroll: true })
  }, [titleRef])
  return (
    <aside
      aria-labelledby="appointment-panel-title"
      onKeyDown={(e) => {
        // Esc fecha (se não for de uma lista aberta dentro do painel, que fecha antes).
        if (e.key === 'Escape' && !e.defaultPrevented) props.onClose()
      }}
      className="theme-neutral flex w-80 shrink-0 flex-col overflow-y-auto rounded-xl bg-(--theme-bg) shadow-[0_1px_3px_0_rgb(15_23_42/0.06),0_1px_2px_-1px_rgb(15_23_42/0.04)] print:hidden"
    >
      {/* Cabeçalho no mesmo padrão do painel "Resumo". */}
      <h2
        id="appointment-panel-title"
        className="sticky top-0 z-10 shrink-0 border-b border-(--theme-border-strong) bg-(--theme-bg) py-2 text-center text-sm font-semibold text-(--theme-text-700)"
      >
        {label}
      </h2>
      <div className="px-5 pt-3">{fields}</div>
      <div className="flex shrink-0 items-center gap-2 px-5 pt-6 pb-5">{footer}</div>
    </aside>
  )
}
