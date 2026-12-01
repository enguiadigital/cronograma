import { useState } from 'react'
import { useConfirm } from '../hooks/useConfirm'
import { activitiesOutsideGrid } from '../lib/operations'
import { gridSettingsValid } from '../lib/settingsDraft'
import type { Activity, GridSettings } from '../types'
import { GridSettingsEditor } from './GridSettingsEditor'
import { Modal } from './Modal'

type Props = {
  /** Aberto (false = animando a saída; ao terminar, `onClosed`). */
  open?: boolean
  onClosed?: () => void
  scheduleName: string
  grid: GridSettings
  /** Atividades deste cronograma (para avisar quantas ficariam fora da grade nova). */
  activities: Activity[]
  /** Salva a grade (um passo de desfazer); as atividades fora dela são excluídas. */
  onSave: (grid: GridSettings) => void
  onClose: () => void
}

/** Grade de um cronograma: dias da semana exibidos e período. Fica em rascunho até "Salvar". */
export function ScheduleGridDialog({ open = true, onClosed, scheduleName, grid: savedGrid, activities, onSave, onClose }: Props) {
  const [grid, setGrid] = useState<GridSettings>(savedGrid)
  const outside = activitiesOutsideGrid(activities, grid).length
  const invalid = !gridSettingsValid(grid)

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
    onSave(grid)
  }

  return (
    <Modal
      open={open}
      onClosed={onClosed}
      title={`Grade de “${scheduleName}”`}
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
        <GridSettingsEditor value={grid} onChange={setGrid} outside={outside} />
      </div>
    </Modal>
  )
}
