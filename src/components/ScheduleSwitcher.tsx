import { Check, Plus } from 'lucide-react'
import { useState } from 'react'
import type { Schedule } from '../types'
import { Menu } from '@base-ui/react/menu'
import { ActionMenu } from './ActionMenu'
import type { MenuEntry } from './ActionMenu'
import { ScheduleAvatar } from './ScheduleAvatar'
import { TooltipButton } from './Tooltip'

type Props = {
  schedules: Schedule[]
  currentId: string
  onSwitch: (id: string) => void
  onCreate: () => void
}

/**
 * Quadrado com as iniciais do cronograma aberto (topo da barra lateral). Clique (ou botão direito)
 * abre o menu: a lista dos cronogramas (✓ no aberto; clique troca) e Novo cronograma. As configurações ficam no botão
 * do fim da barra lateral.
 */
export function ScheduleSwitcher({ schedules, currentId, onSwitch, onCreate }: Props) {
  const [open, setOpen] = useState(false)
  const current = schedules.find((w) => w.id === currentId) ?? schedules[0]

  // Os cronogramas direto no menu (sem submenu), com ✓ no aberto; depois, criar um novo.
  const items: MenuEntry[] = [
    ...schedules.map((w): MenuEntry => ({
      label: w.name,
      icon: <ScheduleAvatar name={w.name} color={w.color} size="sm" />,
      trailing: w.id === current.id ? <Check size={15} className="text-(--theme-text-900)" /> : undefined,
      onSelect: () => w.id !== current.id && onSwitch(w.id),
    })),
    'separator',
    { label: 'Novo cronograma', icon: <Plus size={15} />, onSelect: onCreate },
  ]

  return (
    <ActionMenu open={open} onOpenChange={setOpen} heading="Cronogramas" items={items}>
      <TooltipButton
        render={<Menu.Trigger />}
        content={current.name}
        tooltipDisabled={open}
        aria-label={`Cronograma: ${current.name}`}
        onContextMenu={(e) => {
          e.preventDefault()
          setOpen(true)
        }}
        className="shrink-0 cursor-pointer rounded-lg outline-none hover:opacity-85 focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:ring-offset-2 data-popup-open:opacity-85"
      >
        <ScheduleAvatar name={current.name} color={current.color} size="md" className="size-9 rounded-lg" />
      </TooltipButton>
    </ActionMenu>
  )
}
