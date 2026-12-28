import { cn } from '../lib/misc'
import { gridSettingsValid } from '../lib/settings-draft'
import { DAYS, DAY_INDICES, DAY_SHORT, MIDNIGHT, STEP } from '../lib/time'
import type { DayIndex, GridSettings } from '../types'
import { TimeField } from './time-field'
import { TooltipButton } from './tooltip'

type Props = {
  value: GridSettings
  onChange: (grid: GridSettings) => void
  /** Quantas atividades ficariam fora desses dias/período (e seriam excluídas ao salvar). */
  outside: number
}

/** Grade de um cronograma: quais dias da semana aparecem e o período (início e fim). */
export function GridSettingsEditor({ value, onChange, outside }: Props) {
  const { days, startMinutes, endMinutes } = value
  const valid = gridSettingsValid(value)
  const set = (patch: Partial<GridSettings>) => onChange({ ...value, ...patch })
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
            {/* Hora livre, arredondada para a meia hora (a grade só tem linhas de 30 min). */}
            <TimeField
              id="settings-start"
              label="Início"
              value={startMinutes}
              min={0}
              max={MIDNIGHT - STEP}
              step={STEP}
              snap={STEP}
              onChange={(start) =>
                set({
                  startMinutes: start,
                  endMinutes: endMinutes <= start ? Math.min(MIDNIGHT, start + 60) : endMinutes,
                })
              }
            />
          </div>
          <div>
            <TimeField
              id="settings-end"
              label="Fim"
              value={endMinutes}
              min={startMinutes + STEP}
              max={MIDNIGHT}
              step={STEP}
              snap={STEP}
              onChange={(end) => set({ endMinutes: end })}
            />
          </div>
        </div>
      </fieldset>

      {valid && outside > 0 && (
        <p role="alert" className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          {outside} atividade(s) ficam fora desses dias ou desse período e serão excluídas ao salvar.
        </p>
      )}
    </>
  )
}
