import { Link, useParams } from '@tanstack/react-router'
import { CalendarDays, LayoutGrid } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { DetailsPanel, DetailsToggle } from '../components/details-panel'
import { SMALL_SCREEN } from '../components/drawer-styles'
import { LoadingScreen } from '../components/loading-screen'
import { Logo } from '../components/logo'
import { ScheduleGrid } from '../components/schedule-grid'
import { TooltipButton, TooltipProvider } from '../components/tooltip'
import { ActivityViewPopover, SlotViewPopover } from '../components/view-popover'
import { firebaseEnabled } from '../data/firebase'
import { loadTheme } from '../data/schedule-repository'
import { loadShare } from '../data/shares'
import { useDetailsPanel } from '../hooks/use-details-panel'
import type { DetailsPanelState } from '../hooks/use-details-panel'
import { useMediaQuery } from '../hooks/use-media-query'
import { usePresence } from '../hooks/use-presence'
import type { DatedSlot } from '../lib/agenda'
import { slotKey } from '../lib/agenda'
import { cn } from '../lib/misc'
import type { SharedSchedule } from '../lib/share'
import type { Activity, Schedule } from '../types'
import { AgendaPage } from './agenda-page'

type State =
  { status: 'loading' } | { status: 'missing' } | { status: 'error' } | { status: 'ready'; shared: SharedSchedule }

const noop = () => {}
const NO_SELECTION: ReadonlySet<string> = new Set()

/**
 * Página pública de um cronograma compartilhado por link: abre sem login e só para ver, com a mesma grade e a mesma
 * agenda do app, ocupando a tela toda. `/s/{shareId}` mostra os agendamentos (a agenda, a tela principal) e
 * `/s/{shareId}/schedule`, o cronograma (o cenário principal). No header, o logo e o nome do cronograma e, à direita, os
 * links de uma tela para a outra. Lê a cópia pública (`shares/{shareId}`), que o dono mantém atualizada; encerrado o compartilhamento, avisa que o link não vale.
 */
export function SharedSchedulePage({ agenda }: { agenda: boolean }) {
  const { shareId } = useParams({ strict: false }) as { shareId?: string }
  const [state, setState] = useState<State>({ status: 'loading' })
  const mobile = useMediaQuery(SMALL_SCREEN)
  // Horário da agenda aberto no popover só para ver (clicar de novo na mesma linha fecha).
  const [openSlot, setOpenSlot] = useState<DatedSlot | null>(null)
  const slotPresence = usePresence(agenda && openSlot)
  // "Mais detalhes" do cronograma (só lê a preferência do painel deste aparelho; não grava).
  const details = useDetailsPanel({ remember: false })

  useEffect(() => {
    if (!shareId || !firebaseEnabled) return
    let cancelled = false
    loadShare(shareId).then(
      (shared) => !cancelled && setState(shared ? { status: 'ready', shared } : { status: 'missing' }),
      (error) => {
        console.error('Falha ao abrir o cronograma compartilhado.', error)
        // Sem permissão = o documento não existe (as regras negam a leitura de um id que não existe).
        if (!cancelled)
          setState({ status: (error as { code?: string }).code === 'permission-denied' ? 'missing' : 'error' })
      },
    )
    return () => {
      cancelled = true
    }
  }, [shareId])

  // O tema escolhido neste aparelho (se houver), como no app.
  useEffect(() => {
    const theme = loadTheme()
    if (theme) document.documentElement.dataset.theme = theme
  }, [])

  const schedule = state.status === 'ready' ? state.shared.data.schedules[0] : undefined
  useEffect(() => {
    if (schedule) document.title = `${schedule.name} · Cronogramas`
  }, [schedule])

  const shown: State = !shareId || !firebaseEnabled ? { status: 'missing' } : state
  if (shown.status === 'loading') return <LoadingScreen />
  if (shown.status === 'missing')
    return (
      <Message
        title="Link indisponível"
        text="Este cronograma não está mais compartilhado, ou o link está incompleto. Peça um link novo a quem o enviou."
      />
    )
  if (shown.status === 'error' || !schedule)
    return <Message title="Não foi possível abrir" text="Verifique a conexão com a internet e recarregue a página." />

  const { data } = shown.shared

  const sections = [
    { to: '/s/$shareId', active: agenda, label: 'Agenda', icon: CalendarDays },
    { to: '/s/$shareId/schedule', active: !agenda, label: 'Cronograma', icon: LayoutGrid },
  ] as const

  return (
    <div className="flex h-dvh bg-(--theme-bg) transition-colors print:h-auto print:transition-none">
      {/* Desktop: barra lateral como a do app, com o logo e os links da agenda e do cronograma. */}
      {!mobile && (
        <TooltipProvider>
          <nav
            aria-label="Seções"
            className="flex w-15 shrink-0 flex-col items-center gap-3 bg-(--theme-bg) p-3 print:hidden"
          >
            <Logo className="size-9 shrink-0" />
            {sections.map(({ to, active, label, icon: Icon }) => (
              <TooltipButton
                key={to}
                render={<Link to={to} params={{ shareId: shareId! }} />}
                content={label}
                aria-label={label}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'grid size-9 shrink-0 place-items-center rounded-full outline-none hover:bg-white hover:text-(--theme-icon) focus-visible:ring-2 focus-visible:ring-(--theme-icon)',
                  active ? 'bg-white text-(--theme-icon)' : 'text-(--theme-text-500)',
                )}
              >
                <Icon size={18} />
              </TooltipButton>
            ))}
          </nav>
        </TooltipProvider>
      )}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {/* Desktop: 12px de espaço à direita e embaixo, cantos arredondados (no celular, o card vai até as bordas). */}
        <div className={cn('flex min-h-0 min-w-0 flex-1 flex-col print:p-0', !mobile && 'pr-3 pb-3')}>
          {agenda ? (
            // A agenda tem o próprio header (o nome do cronograma no meio e, à direita, os filtros).
            <AgendaPage
              data={data}
              readOnly
              title={schedule.name}
              headerStart={mobile ? <Logo className="size-9 shrink-0" /> : undefined}
              activeSlotKey={openSlot ? slotKey(openSlot) : null}
              onOpenSlot={(slot) => setOpenSlot((open) => (open && slotKey(open) === slotKey(slot) ? null : slot))}
              onNewAppointment={noop}
              newAppointmentOpen={false}
              onSaveBookable={noop}
              onManageCategories={noop}
            />
          ) : (
            <>
              {/*
                Header do cronograma: o nome sempre no meio; à esquerda, no celular, o logo; à direita, o "Mais
                detalhes". (No desktop, -mr-3 desfaz o espaço da direita, como na tela do cronograma do app.)
              */}
              <header
                className={cn(
                  'grid min-h-15 shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-2 p-3 print:mr-0 print:px-0',
                  !mobile && '-mr-3',
                )}
              >
                <div className="flex justify-self-start">{mobile && <Logo className="size-9 shrink-0" />}</div>
                <h1 className="min-w-0 truncate px-1.5 py-0.5 text-center text-base font-semibold text-(--theme-text-900) sm:text-lg print:text-2xl">
                  {schedule.name}
                </h1>
                <div className="flex justify-self-end">
                  <DetailsToggle state={details} />
                </div>
              </header>
              <SharedGrid data={data} schedule={schedule} mobile={mobile} details={details} />
            </>
          )}
        </div>
        {/* Celular: os links da agenda e do cronograma numa barra embaixo, como as abas do app. */}
        {mobile && (
          <nav
            aria-label="Seções"
            className="theme-neutral flex shrink-0 border-t border-(--theme-border) bg-white pb-[env(safe-area-inset-bottom)] print:hidden"
          >
            {sections.map(({ to, active, label, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                params={{ shareId: shareId! }}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex flex-1 flex-col items-center gap-1 pt-2 pb-1.5 text-xs font-medium transition-colors outline-none focus-visible:bg-slate-50',
                  active ? 'text-(--theme-accent)' : 'text-(--theme-text-500) active:bg-slate-50',
                )}
              >
                <Icon size={22} />
                {label}
              </Link>
            ))}
          </nav>
        )}
      </div>
      {slotPresence.shown && (
        <SlotViewPopover
          key={slotKey(slotPresence.shown)}
          open={slotPresence.open}
          onClosed={slotPresence.onClosed}
          slot={slotPresence.shown}
          getAnchor={() => document.querySelector(`[data-slot-row="${CSS.escape(slotKey(slotPresence.shown!))}"]`)}
          onClose={() => setOpenSlot(null)}
        />
      )}
    </div>
  )
}

/**
 * A grade do app, só para ver (o cenário principal), sem as abas dos cenários. Clicar numa atividade abre o popover só
 * para ver (clicar de novo nela fecha).
 */
function SharedGrid({
  data,
  schedule,
  mobile,
  details,
}: {
  data: SharedSchedule['data']
  schedule: Schedule
  mobile: boolean
  details: DetailsPanelState
}) {
  const [openId, setOpenId] = useState<string | null>(null)
  const scenarioId = schedule.mainScenarioId
  const categories = useMemo(() => new Map(data.categories.map((c) => [c.id, c])), [data.categories])
  const activities: Activity[] = useMemo(
    () => data.activities.filter((a) => a.scenarioId === scenarioId),
    [data.activities, scenarioId],
  )
  const presence = usePresence(activities.find((a) => a.id === openId))
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 lg:flex-row">
      <ScheduleGrid
        scheduleId={schedule.id}
        scenarioId={scenarioId}
        activities={activities}
        categories={categories}
        grid={schedule.grid}
        selectedIds={NO_SELECTION}
        readOnly
        roundedBottom={!mobile}
        sidePanelOpen={details.sideOpen}
        onCreate={noop}
        onCommit={noop}
        onCopy={noop}
        onCommitGroup={noop}
        onCopyGroup={noop}
        onActivityClick={noop}
        onActivityEdit={noop}
        onActivityView={(activity) => setOpenId((id) => (id === activity.id ? null : activity.id))}
      />
      {presence.shown && (
        <ActivityViewPopover
          key={presence.shown.id}
          open={presence.open}
          onClosed={presence.onClosed}
          activity={presence.shown}
          category={categories.get(presence.shown.categoryId)}
          getAnchor={() => document.querySelector(`[data-activity-id="${CSS.escape(presence.shown!.id)}"]`)}
          onClose={() => setOpenId(null)}
        />
      )}
      {/* "Mais detalhes" à direita da grade (em telas menores, um drawer): horas e atividades por categoria e por dia. */}
      <DetailsPanel
        state={details}
        mobile={mobile}
        scenarioId={schedule.mainScenarioId}
        days={schedule.grid.days}
        activities={activities}
        categories={data.categories}
      />
    </div>
  )
}

/** Link sem cronograma (não existe mais, ou falha ao abrir): o aviso no meio da tela. */
function Message({ title, text }: { title: string; text: string }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-(--theme-bg) p-6 text-center">
      <div>
        <Logo className="mx-auto size-10" />
        <p className="mt-4 font-medium text-(--theme-text-900)">{title}</p>
        <p className="mx-auto mt-1 max-w-sm text-sm text-(--theme-text-500)">{text}</p>
      </div>
    </div>
  )
}
