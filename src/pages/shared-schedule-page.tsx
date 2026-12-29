import { Link, useParams } from '@tanstack/react-router'
import { CalendarDays, LayoutGrid } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { SMALL_SCREEN } from '../components/drawer-styles'
import { LoadingScreen } from '../components/loading-screen'
import { Logo } from '../components/logo'
import { ScheduleGrid } from '../components/schedule-grid'
import { firebaseEnabled } from '../data/firebase'
import { loadTheme } from '../data/schedule-repository'
import { loadShare } from '../data/shares'
import { useMediaQuery } from '../hooks/use-media-query'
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

  return (
    <div className="flex h-dvh flex-col bg-(--theme-bg) transition-colors print:h-auto print:transition-none">
      {/* Header: à esquerda o logo e o nome do cronograma; à direita, os links da agenda e do cronograma. */}
      <header className="flex min-h-15 shrink-0 items-center gap-3 p-3">
        <Logo className="size-9 shrink-0" />
        <h1 className="min-w-0 flex-1 truncate text-base font-semibold text-(--theme-text-900) sm:text-lg">
          {schedule.name}
        </h1>
        <nav aria-label="Seções" className="flex shrink-0 items-center gap-1 print:hidden">
          <SectionLink
            to="/s/$shareId"
            shareId={shareId!}
            active={agenda}
            label="Agenda"
            icon={<CalendarDays size={18} />}
          />
          <SectionLink
            to="/s/$shareId/schedule"
            shareId={shareId!}
            active={!agenda}
            label="Cronograma"
            icon={<LayoutGrid size={18} />}
          />
        </nav>
      </header>
      {/* Desktop: 12px de espaço nos lados e embaixo, cantos arredondados (no celular, o card vai até as bordas). */}
      <div className={cn('flex min-h-0 min-w-0 flex-1 flex-col print:p-0', !mobile && 'px-3 pb-3')}>
        {agenda ? (
          <AgendaPage
            data={data}
            readOnly
            hideHeader
            activeSlotKey={null}
            onOpenSlot={noop}
            onNewAppointment={noop}
            newAppointmentOpen={false}
            onSaveBookable={noop}
            onManageCategories={noop}
          />
        ) : (
          <SharedGrid data={data} schedule={schedule} mobile={mobile} />
        )}
      </div>
    </div>
  )
}

/** Link do header (agenda ou cronograma): o da tela aberta fica com o fundo branco e na cor do tema. No celular, só o ícone. */
function SectionLink({
  to,
  shareId,
  active,
  label,
  icon,
}: {
  to: '/s/$shareId' | '/s/$shareId/schedule'
  shareId: string
  active: boolean
  label: string
  icon: ReactNode
}) {
  return (
    <Link
      to={to}
      params={{ shareId }}
      aria-current={active ? 'page' : undefined}
      aria-label={label}
      className={cn(
        'flex h-9 items-center gap-2 rounded-full px-2.5 text-sm font-medium outline-none hover:bg-white hover:text-(--theme-icon) focus-visible:ring-2 focus-visible:ring-(--theme-icon) sm:px-3.5',
        active ? 'bg-white text-(--theme-icon)' : 'text-(--theme-text-500)',
      )}
    >
      {icon}
      <span className="max-sm:hidden">{label}</span>
    </Link>
  )
}

/** A grade do app, só para ver (o cenário principal), sem as abas dos cenários. */
function SharedGrid({ data, schedule, mobile }: { data: SharedSchedule['data']; schedule: Schedule; mobile: boolean }) {
  const scenarioId = schedule.mainScenarioId
  const categories = useMemo(() => new Map(data.categories.map((c) => [c.id, c])), [data.categories])
  const activities: Activity[] = useMemo(
    () => data.activities.filter((a) => a.scenarioId === scenarioId),
    [data.activities, scenarioId],
  )
  return (
    <ScheduleGrid
      scheduleId={schedule.id}
      scenarioId={scenarioId}
      activities={activities}
      categories={categories}
      grid={schedule.grid}
      selectedIds={NO_SELECTION}
      readOnly
      roundedBottom={!mobile}
      onCreate={noop}
      onCommit={noop}
      onCopy={noop}
      onCommitGroup={noop}
      onCopyGroup={noop}
      onActivityClick={noop}
      onActivityEdit={noop}
    />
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
