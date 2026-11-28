import { cn } from '../lib/misc'
import { gridSettingsValid } from '../lib/settingsDraft'
import { DAYS, DAY_INDICES, DAY_SHORT, MIDNIGHT, STEP, timeSelectOptions } from '../lib/time'
import type { DayIndex, ScheduleSettings } from '../types'
import { Select } from './Select'
import { TooltipButton } from './Tooltip'

type Props = {
  value: ScheduleSettings
  onChange: (settings: ScheduleSettings) => void
  /** Quantas atividades ficariam fora desses dias/período (e seriam excluídas ao salvar). */
  outside: number
  /** Mostra o aviso de que dias e período valem para todas as agendas (padrão: sim). */
  showScopeNote?: boolean
}

/** Seção "Grade" das configurações: quais dias da semana aparecem e o período (início e fim). */
export function GridSettingsEditor({ value, onChange, outside, showScopeNote = true }: Props) {
  const { days, startMinutes, endMinutes } = value
  const valid = gridSettingsValid(value)
  const set = (patch: Partial<ScheduleSettings>) => onChange({ ...value, ...patch })
  const toggleDay = (day: DayIndex) =>
    set({ days: (days.includes(day) ? days.filter((d) => d !== day) : [...days, day]).sort((a, b) => a - b) })

  // Sem um grupo próprio: dias, período e avisos seguem o gap de quem os contém (página ou modal).
  return (
    <>
      <fieldset>
        <legend className="label mb-1.5">Dias da semana</legend>
        {/* Mesmo estilo das bolinhas de dia do popover da atividade, um pouco maiores (44px, texto de 14px). */}
        <div className="flex flex-wrap gap-1.5">
          {DAY_INDICES.map((d) => {
            const checked = days.includes(d)
            return (
              <TooltipButton
                key={d}
                render={<label />}
                content={DAYS[d]}
                side="top"
                className={cn(
                  'grid size-11 cursor-pointer place-items-center rounded-full text-sm font-medium ring-1 transition-colors has-focus-visible:ring-2 has-focus-visible:ring-offset-1',
                  checked
                    ? 'bg-(--theme-accent) text-white ring-(--theme-accent)'
                    : 'text-(--theme-text-600) ring-slate-200 hover:bg-slate-50 has-focus-visible:ring-slate-400',
                )}
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={checked}
                  onChange={() => toggleDay(d)}
                  aria-label={DAYS[d]}
                />
                {DAY_SHORT[d]}
              </TooltipButton>
            )
          })}
        </div>
        {days.length === 0 && <p className="mt-1.5 text-sm text-red-600">Escolha pelo menos um dia.</p>}
      </fieldset>

      <fieldset>
        <legend className="label mb-1.5">Período</legend>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Select
              id="settings-start"
              label="Início"
              labelClassName="sr-only"
              value={String(startMinutes)}
              options={timeSelectOptions(0, MIDNIGHT - STEP)}
              onChange={(v) => {
                const start = Number(v)
                set({
                  startMinutes: start,
                  endMinutes: endMinutes <= start ? Math.min(MIDNIGHT, start + 60) : endMinutes,
                })
              }}
              popupMinWidth="min-w-32"
            />
          </div>
          <div>
            <Select
              id="settings-end"
              label="Fim"
              labelClassName="sr-only"
              value={String(endMinutes)}
              options={timeSelectOptions(startMinutes + STEP, MIDNIGHT)}
              onChange={(v) => set({ endMinutes: Number(v) })}
              popupMinWidth="min-w-32"
            />
          </div>
        </div>
      </fieldset>

      {showScopeNote && <p className="text-sm text-(--theme-text-500)">Dias e período valem para todas as agendas.</p>}
      {valid && outside > 0 && (
        <p role="alert" className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          {outside} atividade(s) ficam fora desses dias ou desse período e serão excluídas ao salvar.
        </p>
      )}
    </>
  )
}
