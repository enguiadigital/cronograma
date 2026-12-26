import { Menu } from '@base-ui/react/menu'
import { Tabs } from '@base-ui/react/tabs'
import { Check, Layers, MoreHorizontal, Pencil, Plus, Star, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { cn } from '../lib/misc'
import { formatDuration } from '../lib/time'
import type { Activity, Category, Schedule, ScheduleVersion } from '../types'
import { ActionMenu } from './ActionMenu'
import { Summary } from './Summary'
import { TooltipButton } from './Tooltip'

export type DetailsTab = 'details' | 'versions'

type Props = {
  schedule: Schedule
  /** Versão aberta na grade. */
  versionId: string
  /** Atividades do cronograma (de todas as versões). */
  activities: Activity[]
  categories: Category[]
  tab: DetailsTab
  onTabChange: (tab: DetailsTab) => void
  /** Abre a versão na grade. */
  onOpenVersion: (versionId: string) => void
  /** Cria uma versão nova (cópia da aberta) e abre ela na grade. */
  onCreateVersion: () => void
  onRenameVersion: (versionId: string, name: string) => void
  onSetMainVersion: (versionId: string) => void
  onRemoveVersion: (version: ScheduleVersion) => void
  /** Classe do cabeçalho das abas (no painel: fixo no topo, no padrão do cabeçalho dos dias da grade). */
  headerClassName?: string
  /** Classe do conteúdo de cada aba. */
  panelClassName?: string
}

const tabClass =
  'relative flex-1 cursor-pointer py-2 text-center text-sm font-semibold text-(--theme-text-500) outline-none transition-colors hover:text-(--theme-text-800) focus-visible:text-(--theme-text-900) data-active:text-(--theme-text-900)'

/**
 * "Mais detalhes" do cronograma (painel ao lado da grade ou drawer no celular), em duas abas: "Detalhes" (horas e
 * atividades por categoria da versão aberta) e "Versões" (criar, abrir, renomear, excluir e escolher a principal, que
 * é a usada na agenda).
 */
export function ScheduleDetails(props: Props) {
  const { versionId, activities, categories, tab, onTabChange, headerClassName, panelClassName } = props
  return (
    <Tabs.Root value={tab} onValueChange={(value) => onTabChange(value as DetailsTab)} className="flex flex-col">
      <Tabs.List className={cn('relative flex border-b border-(--theme-border-strong)', headerClassName)}>
        <Tabs.Tab value="details" className={tabClass}>
          Detalhes
        </Tabs.Tab>
        <Tabs.Tab value="versions" className={tabClass}>
          Versões
        </Tabs.Tab>
        {/* Linha embaixo da aba ativa, deslizando entre elas. */}
        <Tabs.Indicator className="absolute -bottom-px left-(--active-tab-left) h-0.5 w-(--active-tab-width) rounded-full bg-(--theme-accent) transition-[left,width] duration-200 ease-out" />
      </Tabs.List>
      <Tabs.Panel value="details" className={cn('outline-none', panelClassName)}>
        <Summary activities={activities.filter((a) => a.versionId === versionId)} categories={categories} />
      </Tabs.Panel>
      <Tabs.Panel value="versions" className={cn('outline-none', panelClassName)}>
        <Versions {...props} />
      </Tabs.Panel>
    </Tabs.Root>
  )
}

/** Lista de versões: a aberta na grade fica destacada; a principal tem uma estrela. */
function Versions({
  schedule,
  versionId,
  activities,
  onOpenVersion,
  onCreateVersion,
  onRenameVersion,
  onSetMainVersion,
  onRemoveVersion,
}: Props) {
  const [menuId, setMenuId] = useState<string | null>(null)
  /** Versão sendo renomeada (o nome vira um campo de texto). */
  const [renamingId, setRenamingId] = useState<string | null>(null)
  /** "Renomear" leva o foco para o campo do nome: ao fechar, o menu não devolve o foco ao botão. */
  const renamingFromMenuRef = useRef(false)

  const stats = (id: string) => {
    const own = activities.filter((a) => a.versionId === id)
    if (own.length === 0) return 'Nenhuma atividade'
    const minutes = own.reduce((sum, a) => sum + a.endMinutes - a.startMinutes, 0)
    return `${own.length} ${own.length === 1 ? 'atividade' : 'atividades'} · ${formatDuration(minutes)}`
  }

  // Só a versão de sempre: explica para que servem as versões, com o botão de criar a primeira cópia.
  if (schedule.versions.length === 1) {
    return (
      <div className="flex flex-col items-center px-2 pt-6 pb-2 text-center">
        <span className="grid size-12 place-items-center rounded-full bg-(--theme-accent)/10 text-(--theme-accent)">
          <Layers size={22} />
        </span>
        <h3 className="mt-4 text-sm font-semibold text-(--theme-text-900)">Faça mudanças sem afetar a agenda</h3>
        <p className="mt-1 text-sm text-(--theme-text-500)">
          Crie versões para editar à vontade e escolha qual será a principal.
        </p>
        <button type="button" onClick={onCreateVersion} className="btn btn-primary mt-5 w-full">
          <Plus size={16} /> Nova versão
        </button>
      </div>
    )
  }

  return (
    <div>
      <ul className="space-y-1">
        {schedule.versions.map((version) => {
          const main = version.id === schedule.mainVersionId
          const open = version.id === versionId
          return (
            <li
              key={version.id}
              className={cn(
                'group flex items-center gap-1 rounded-lg',
                open ? 'bg-(--theme-accent)/10' : 'hover:bg-slate-100',
              )}
            >
              {renamingId === version.id ? (
                <RenameField
                  initial={version.name}
                  onDone={(name) => {
                    setRenamingId(null)
                    if (name && name !== version.name) onRenameVersion(version.id, name)
                  }}
                />
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenVersion(version.id)}
                  aria-current={open ? 'true' : undefined}
                  className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-lg py-2 pl-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-(--theme-accent)"
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span
                        className={cn(
                          'truncate text-sm font-medium',
                          open ? 'text-(--theme-text-900)' : 'text-(--theme-text-700)',
                        )}
                      >
                        {version.name}
                      </span>
                      {main && (
                        <span title="Versão principal (usada na agenda)" className="shrink-0 text-(--theme-accent)">
                          <Star size={14} aria-hidden className="fill-current" />
                          <span className="sr-only">(principal)</span>
                        </span>
                      )}
                    </span>
                    <span className="block truncate text-xs text-(--theme-text-500)">{stats(version.id)}</span>
                  </span>
                </button>
              )}
              <ActionMenu
                open={menuId === version.id}
                onOpenChange={(next) => setMenuId(next ? version.id : null)}
                heading={version.name}
                items={[
                  {
                    label: 'Usar na agenda',
                    icon: <Star size={15} />,
                    onSelect: () => onSetMainVersion(version.id),
                    disabled: main,
                    trailing: main ? <Check size={15} /> : undefined,
                  },
                  {
                    label: 'Renomear',
                    icon: <Pencil size={15} />,
                    onSelect: () => {
                      renamingFromMenuRef.current = true
                      setRenamingId(version.id)
                    },
                  },
                  'separator',
                  {
                    // A principal não pode ser excluída: antes, escolha outra como principal.
                    label: main ? 'Excluir (é a principal)' : 'Excluir',
                    icon: <Trash2 size={15} />,
                    onSelect: () => onRemoveVersion(version),
                    disabled: main,
                    danger: true,
                  },
                ]}
                placement="below"
                finalFocus={() => {
                  const keep = !renamingFromMenuRef.current
                  renamingFromMenuRef.current = false
                  return keep
                }}
              >
                <TooltipButton
                  render={<Menu.Trigger />}
                  content="Opções"
                  side="left"
                  tooltipDisabled={menuId === version.id}
                  className="mr-1 grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-(--theme-text-500) outline-none hover:bg-slate-900/5 hover:text-(--theme-text-900) focus-visible:ring-2 focus-visible:ring-(--theme-accent) data-popup-open:bg-slate-900/10"
                  aria-label={`Opções de ${version.name}`}
                >
                  <MoreHorizontal size={16} />
                </TooltipButton>
              </ActionMenu>
            </li>
          )
        })}
      </ul>
      <button type="button" onClick={onCreateVersion} className="btn btn-secondary btn-sm mt-3 w-full">
        <Plus size={15} /> Nova versão
      </button>
    </div>
  )
}

/** Campo do nome ao renomear: Enter ou sair do campo salva; Esc cancela. Nome vazio não muda nada. */
function RenameField({ initial, onDone }: { initial: string; onDone: (name: string | null) => void }) {
  const [name, setName] = useState(initial)
  /** Já terminou (Enter, Esc ou saiu do campo): o blur de quando o campo some não conta de novo. */
  const doneRef = useRef(false)
  const finish = (value: string | null) => {
    if (doneRef.current) return
    doneRef.current = true
    onDone(value)
  }
  return (
    <input
      // eslint-disable-next-line jsx-a11y/no-autofocus -- o campo aparece ao escolher "Renomear"
      autoFocus
      value={name}
      aria-label="Nome da versão"
      onChange={(e) => setName(e.target.value)}
      onFocus={(e) => e.currentTarget.select()}
      onBlur={() => finish(name.trim() || null)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') finish(name.trim() || null)
        if (e.key === 'Escape') {
          e.stopPropagation()
          finish(null)
        }
      }}
      className="input mx-1.5 my-1 min-w-0 flex-1 rounded-md bg-white px-2"
    />
  )
}
