import { useState } from 'react'
import { useConfirm } from '../hooks/use-confirm'
import { activitiesOutsideGrid } from '../lib/operations'
import { gridSettingsValid } from '../lib/settings-draft'
import type { Activity, GridSettings } from '../types'
import { GridSettingsEditor } from './grid-settings-editor'
import { Modal } from './modal'

type Props = {
  /** Aberto (false = animando a saída; ao terminar, `onClosed`). */
  open?: boolean
  onClosed?: () => void
  name: string
  grid: GridSettings
  /** Atividades deste cronograma (para avisar quantas ficariam fora da grade nova). */
  activities: Activity[]
  /** Salva o nome e a grade (um passo de desfazer); as atividades fora da grade são excluídas. */
  onSave: (name: string, grid: GridSettings) => void
  onClose: () => void
}

/**
 * Editar um cronograma: nome, dias da semana exibidos e período. Fica em rascunho até "Salvar" (ou Enter no nome).
 */
export function ScheduleEditDialog({
  open = true,
  onClosed,
  name: savedName,
  grid: savedGrid,
  activities,
  onSave,
  onClose,
}: Props) {
  const [name, setName] = useState(savedName)
  const [grid, setGrid] = useState<GridSettings>(savedGrid)
  const trimmed = name.trim()
  const outside = activitiesOutsideGrid(activities, grid).length
  const invalid = !trimmed || !gridSettingsValid(grid)

  const confirm = useConfirm()
  const save = async () => {
    if (invalid) return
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
    onSave(trimmed, grid)
  }

  return (
    <Modal
      open={open}
      onClosed={onClosed}
      title="Editar profissional"
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className="btn btn-secondary ml-auto">
            Cancelar
          </button>
          <button type="button" onClick={save} disabled={invalid} className="btn btn-primary">
            Salvar
          </button>
        </>
      }
    >
      <div className="space-y-6">
        <div>
          <label htmlFor="edit-schedule-name" className="label">
            Nome
          </label>
          <input
            id="edit-schedule-name"
            data-autofocus
            className="input"
            value={name}
            maxLength={80}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                void save()
              }
            }}
          />
        </div>
        <GridSettingsEditor value={grid} onChange={setGrid} outside={outside} />
      </div>
    </Modal>
  )
}
