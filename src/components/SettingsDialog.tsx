import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { activitiesOutsideSettings } from '../lib/operations'
import type { Activity, ScheduleSettings } from '../types'
import { gridSettingsValid } from '../lib/settingsDraft'
import { GridSettingsEditor } from './GridSettingsEditor'
import { useConfirm } from '../hooks/useConfirm'
import { Modal } from './Modal'
import { ScheduleThemePicker } from './ScheduleThemePicker'
import { TooltipButton } from './Tooltip'

type Props = {
  /** Aberto (false = animando a saída; ao terminar, `onClosed`). */
  open?: boolean
  onClosed?: () => void
  /** Nome do cronograma aberto (editável). */
  scheduleName: string
  /** Família de cor do Tailwind do cronograma (ícone, fundo e bordas) ou undefined (padrão). */
  scheduleColor: string | undefined
  onDeleteSchedule: () => void
  settings: ScheduleSettings
  /** Todas as atividades (de todas as agendas). */
  activities: Activity[]
  /** Salva nome e cor do cronograma e grade de uma vez (um único passo de desfazer). */
  onSave: (changes: { scheduleName: string; scheduleColor: string | undefined; settings: ScheduleSettings }) => void
  /** Mostra a cor escolhida na página antes de salvar (prévia). */
  onPreviewColor: (color: string | undefined) => void
  onClose: () => void
}

/**
 * Configurações do cronograma aberto, tudo numa página só: nome e tema e grade (dias e período). A lixeira no
 * cabeçalho, ao lado do ×, exclui o cronograma (com a própria confirmação, fora do rascunho).
 * Nome, tema e grade ficam em rascunho até "Salvar".
 */
export function SettingsDialog({
  open = true,
  onClosed,
  scheduleName,
  scheduleColor,
  onPreviewColor,
  onDeleteSchedule,
  settings,
  activities,
  onSave,
  onClose,
}: Props) {
  const [name, setName] = useState(scheduleName)
  const [color, setColor] = useState(scheduleColor)
  const [grid, setGrid] = useState<ScheduleSettings>(settings)

  const outside = activitiesOutsideSettings(activities, grid).length
  const gridInvalid = !gridSettingsValid(grid)
  const nameInvalid = name.trim() === ''

  const confirm = useConfirm()
  const save = async () => {
    if (nameInvalid || gridInvalid) return
    if (
      outside > 0 &&
      !(await confirm({
        title: 'Excluir atividades fora da grade?',
        message: `${outside} atividade(s) ficam fora desses dias ou desse período e serão excluídas ao salvar.`,
        confirmLabel: 'Salvar e excluir',
        danger: true,
      }))
    ) {
      return
    }
    onSave({ scheduleName: name.trim(), scheduleColor: color, settings: grid })
  }

  return (
    <Modal
      open={open}
      onClosed={onClosed}
      title="Configurações"
      onClose={onClose}
      actions={
        <TooltipButton
          onClick={onDeleteSchedule}
          content="Excluir cronograma"
          side="bottom"
          className="btn-icon hover:bg-red-50 hover:text-red-600"
          aria-label="Excluir cronograma"
        >
          <Trash2 size={16} />
        </TooltipButton>
      }
      footer={
        <>
          <button type="button" onClick={onClose} className="btn btn-secondary ml-auto">
            Cancelar
          </button>
          <button type="button" onClick={save} disabled={nameInvalid || gridInvalid} className="btn btn-primary">
            Salvar
          </button>
        </>
      }
    >
      <div className="space-y-6">
        <div>
          {/* Prévia do ícone com o ✎ do tema (abre a paleta) e, ao lado, o nome. */}
          <div className="flex items-center gap-3">
            <ScheduleThemePicker
              name={name}
              value={color}
              onChange={(c) => {
                setColor(c)
                onPreviewColor(c)
              }}
            />
            <div className="min-w-0 flex-1">
              <label htmlFor="schedule-name" className="label">
                Nome
              </label>
              <input
                id="schedule-name"
                className="input"
                value={name}
                maxLength={60}
                onChange={(e) => setName(e.target.value)}
                aria-invalid={nameInvalid}
                placeholder="Ex.: Clínica, Escola, Faculdade…"
              />
            </div>
          </div>
          {nameInvalid && <p className="mt-1.5 text-sm text-red-600">Dê um nome ao cronograma.</p>}
        </div>

        <GridSettingsEditor value={grid} onChange={setGrid} outside={outside} />
      </div>
    </Modal>
  )
}
