import { Menu } from '@base-ui/react/menu'
import { ChevronDown, Plus, Star } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { cn } from '../lib/misc'
import type { Scenario } from '../types'
import { TooltipButton } from './tooltip'
import { ScenarioMenu } from './scenario-menu'
import { ScenarioRenameField } from './scenario-rename-field'

export type ScenarioTabsProps = {
  scenarios: Scenario[]
  /** O principal (o que vale na agenda): estrela antes do nome. */
  mainScenarioId: string
  /** A aberta na grade. */
  activeId: string
  onOpen: (id: string) => void
  /** Novo cenário (cópia do aberto). */
  onCreate: () => void
  onSetMain: (id: string) => void
  onRename: (id: string, name: string) => void
  onRemove: (scenario: Scenario) => void
  /** Cenário que acabou de virar o principal: a estrela dele anima mesmo se a aba acabou de aparecer. */
  popStarId?: string | null
}

/** Intervalo máximo entre dois cliques na mesma aba para contar como clique duplo (renomear). */
const DOUBLE_CLICK_MS = 400
/**
 * Último clique numa aba. Fora do componente de propósito: abrir um cenário remonta a
 * grade (e estas abas), e o segundo clique do clique duplo chega já nas abas novas.
 */
const lastClick = { id: '', time: 0 }

/**
 * Rodapé da grade: os cenários do cronograma como abas (como as de uma planilha). Fundo branco; a
 * aberta fica com a linha de destaque em cima e o nome em negrito. Cada aba tem a setinha que abre o menu do cenário
 * (Usar na agenda, Renomear, Excluir), sem trocar de aba; o botão direito abre o mesmo menu. Renomear vira um campo na própria aba.
 * Clicar noutra aba a abre; dois cliques renomeiam; o + cria um cenário a partir
 * da aberta.
 */
export function ScenarioTabs({
  scenarios,
  mainScenarioId,
  activeId,
  onOpen,
  onCreate,
  onSetMain,
  onRename,
  onRemove,
  popStarId,
}: ScenarioTabsProps) {
  /** Menu aberto: de qual cenário e, pelo botão direito, em que ponto. */
  const [menu, setMenu] = useState<{ id: string; x?: number; y?: number } | null>(null)
  const [renamingId, setRenamingId] = useState<string | null>(null)

  return (
    <div className="flex h-[38px] shrink-0 items-stretch border-t border-(--theme-border-strong) bg-white select-none print:hidden">
      <div role="tablist" aria-label="Cenários" className="flex min-w-0 items-stretch overflow-x-auto">
        {scenarios.map((v) => {
          const active = v.id === activeId
          const main = v.id === mainScenarioId
          const menuOpen = menu?.id === v.id
          const at = menuOpen && menu.x !== undefined ? { x: menu.x, y: menu.y ?? 0 } : null
          return (
            <div
              key={v.id}
              onContextMenu={(e) => {
                e.preventDefault()
                if (renamingId !== v.id) setMenu({ id: v.id, x: e.clientX, y: e.clientY })
              }}
              className={cn(
                '-mt-px flex max-w-60 shrink-0 items-stretch border-t-2 border-r border-r-(--theme-border) text-sm transition-colors',
                active
                  ? 'border-t-(--theme-accent) font-medium text-(--theme-text-900)'
                  : 'border-t-transparent text-(--theme-text-500) hover:bg-slate-50 hover:text-(--theme-text-900)',
              )}
            >
              {renamingId === v.id ? (
                <ScenarioRenameField
                  // (ml-3 + os 2px de padding do campo = os 14px do nome na aba)
                  className="mr-1 ml-3 h-7 min-h-0 max-w-52 min-w-16 self-center py-0 text-sm"
                  // No lugar da setinha: o ✓ aplica o nome.
                  confirmClassName="mr-1 grid w-6 shrink-0 cursor-pointer place-items-center self-center rounded py-1 text-(--theme-accent) outline-none hover:bg-slate-900/5 focus-visible:ring-2 focus-visible:ring-(--theme-accent)"
                  initial={v.name}
                  onDone={(name) => {
                    setRenamingId(null)
                    if (name && name !== v.name) onRename(v.id, name)
                  }}
                />
              ) : (
                <button
                  type="button"
                  role="tab"
                  aria-selected={active}
                  title={main ? `${v.name} (principal, usado na agenda)` : v.name}
                  // Aba fechada: abre o cenário. Dois cliques seguidos (mesmo começando numa aba fechada) renomeiam.
                  onClick={() => {
                    const now = Date.now()
                    if (lastClick.id === v.id && now - lastClick.time < DOUBLE_CLICK_MS) {
                      lastClick.id = ''
                      setMenu(null)
                      setRenamingId(v.id)
                      return
                    }
                    lastClick.id = v.id
                    lastClick.time = now
                    if (!active) onOpen(v.id)
                  }}
                  className="flex min-w-0 cursor-pointer items-center py-2 pr-1 pl-3.5 outline-none focus-visible:ring-2 focus-visible:ring-(--theme-accent) focus-visible:ring-inset"
                >
                  {/* Estrela do principal: ao escolher outro, sai encolhendo desta aba e entra girando na nova (a
                      largura também anima, para a aba não pular). Sem animação ao abrir a grade. */}
                  <AnimatePresence initial={v.id === popStarId}>
                    {main && (
                      <motion.span
                        key="star"
                        initial={{ scale: 0, rotate: -45, width: 0, marginRight: 0 }}
                        animate={{ scale: 1, rotate: 0, width: 12, marginRight: 6 }}
                        exit={{ scale: 0, rotate: 0, width: 0, marginRight: 0 }}
                        transition={{
                          type: 'spring',
                          stiffness: 500,
                          damping: 22,
                          width: { duration: 0.2, ease: 'easeOut' },
                          marginRight: { duration: 0.2, ease: 'easeOut' },
                        }}
                        className="flex shrink-0 text-(--theme-accent)"
                      >
                        <Star size={12} aria-label="Principal" className="shrink-0 fill-current" />
                      </motion.span>
                    )}
                  </AnimatePresence>
                  <span className="truncate">{v.name}</span>
                </button>
              )}
              <ScenarioMenu
                open={menuOpen}
                onOpenChange={(next) => setMenu(next ? { id: v.id } : null)}
                heading={v.name}
                main={main}
                onSetMain={() => onSetMain(v.id)}
                onRename={() => setRenamingId(v.id)}
                onRemove={() => onRemove(v)}
                // Pelo botão direito: no ponto do clique; pela setinha: acima dela.
                anchor={at ? { getBoundingClientRect: () => new DOMRect(at.x, at.y, 0, 0) } : undefined}
                placement="below"
              >
                {/* Setinha (em todas as abas): abre o menu do cenário. */}
                {renamingId !== v.id && (
                  <Menu.Trigger
                    aria-label={`Opções de ${v.name}`}
                    className="mr-1 grid w-6 cursor-pointer place-items-center self-center rounded py-1 text-(--theme-text-500) outline-none hover:bg-slate-900/5 hover:text-(--theme-text-900) focus-visible:ring-2 focus-visible:ring-(--theme-accent) data-popup-open:bg-slate-900/10"
                  >
                    <ChevronDown size={14} />
                  </Menu.Trigger>
                )}
              </ScenarioMenu>
            </div>
          )
        })}
      </div>
      <TooltipButton
        onClick={onCreate}
        content="Novo cenário (cópia do aberto)"
        side="top"
        aria-label="Novo cenário"
        className="mx-1 grid size-7 shrink-0 cursor-pointer place-items-center self-center rounded-md text-(--theme-text-500) outline-none hover:bg-slate-900/5 hover:text-(--theme-text-900) focus-visible:ring-2 focus-visible:ring-(--theme-accent)"
      >
        <Plus size={16} />
      </TooltipButton>
    </div>
  )
}
