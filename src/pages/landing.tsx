import {
  ArrowRight,
  ArrowUpRight,
  CalendarCheck,
  CalendarDays,
  Check,
  ChevronDown,
  Copy,
  Info,
  Layers,
  Link2,
  MapPin,
  Plus,
  Printer,
  Settings,
  SlidersHorizontal,
  Smartphone,
  Star,
  Tags,
  Undo2,
  Users,
  Video,
} from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { Logo } from '../components/logo'
import { weekOf } from '../lib/agenda'
import { contrastText } from '../lib/color'
import { addDays, formatDateLong, todayISO } from '../lib/dates'
import { cn, initials } from '../lib/misc'
import { DAYS, STEP, formatDuration, formatMinutes, formatRange } from '../lib/time'
import { firebaseEnabled } from '../data/firebase'

/**
 * Landing page: a página inicial (`/`), e a única tela sem login, com a copy voltada para escolas (a recepção que
 * marca reposições, aulas extras e reforço com os professores pelo WhatsApp). Sempre nas cores padrão do app
 * (`.landing-theme`, sem seguir o tema escolhido).
 *
 * Visual: fundo branco e muito respiro, títulos enormes e curtos (uma palavra em itálico com serifa), botões em pílula
 * pretos e, em cada bloco, "um título, uma frase, uma interface de verdade" (cards do próprio app, em HTML) dentro de
 * painéis cinza bem arredondados. De cima para baixo: hero, a faixa dos tipos de aula, a prévia interativa do app, os
 * três passos (a grade, o agendamento e o link do professor), a pergunta do WhatsApp, os recursos, as perguntas e a
 * chamada final.
 */
type Props = {
  /** "Criar a agenda da minha escola": abre o "Novo profissional" (sem login, antes o "Entrar"). */
  onCreate: () => void
}

export function Landing({
  onCreate,
  onOpenApp,
  onSignIn,
}: Props & {
  /** Com login (ou sem o Firebase): "Abrir o app", no header, vai para a agenda. */
  onOpenApp?: () => void
  /** Sem login (com o Firebase configurado): "Entrar", no header, entra com o Google (e abre os dados da conta). */
  onSignIn?: () => void
}) {
  return (
    // Rola por conta própria (o app ocupa a altura da tela, sem rolagem da página).
    <div className="landing-theme min-h-0 flex-1 overflow-y-auto scroll-smooth bg-white text-(--theme-text-900)">
      <Nav onCreate={onCreate} onOpenApp={onOpenApp} onSignIn={onSignIn} />
      <main>
        <Hero onCreate={onCreate} />
        <CategoryStrip />
        <PreviewBlock />
        <Steps />
        <Question />
        <Features />
        <Faq />
        <FinalCta onCreate={onCreate} />
      </main>
      <Footer />
    </div>
  )
}

/* ---------- Peças comuns ---------- */

/** Largura e respiro laterais de todas as seções. */
const container = 'mx-auto w-full max-w-6xl px-6'

/** Sombra dos cards brancos (a mesma dos painéis do app). */
const panelShadow = 'shadow-[0_1px_3px_0_rgb(15_23_42/0.06),0_1px_2px_-1px_rgb(15_23_42/0.04)]'

/** Card branco das interfaces dentro dos painéis cinza (o card do app, com uma sombra mais funda). */
const uiCard = 'rounded-2xl bg-white shadow-[0_12px_40px_-12px_rgb(15_23_42/0.18)] ring-1 ring-slate-900/5'

/** Painel cinza bem arredondado, o fundo de cada bloco. */
const softPanel = 'rounded-[2rem] bg-neutral-100'

/** Botão em pílula (preto, ou branco com contorno). */
const pill =
  'inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-full px-6 text-base font-medium outline-none transition focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:ring-offset-2'
const pillDark = cn(pill, 'bg-slate-900 text-white hover:bg-slate-700')
const pillLight = cn(pill, 'bg-white text-slate-900 ring-1 ring-slate-900/10 hover:bg-neutral-50')

/** Embaixo dos botões de criar: como começar (com login pelo Google ou, sem o Firebase, direto no navegador). */
const START_NOTE = firebaseEnabled
  ? 'Grátis para começar. Entre com sua conta Google, nada para instalar.'
  : 'Grátis para começar. Direto no navegador, nada para instalar.'

/** Uma palavra em destaque nos títulos: itálico com serifa, no mesmo tamanho. */
function Em({ children }: { children: ReactNode }) {
  return <em className="font-serif font-normal italic">{children}</em>
}

/** Título de bloco: enorme, curto e apertado. */
function BlockTitle({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <h2 className={cn('text-4xl font-semibold tracking-tighter text-balance sm:text-5xl lg:text-6xl', className)}>
      {children}
    </h2>
  )
}

/** Botão "Criar a agenda da minha escola" (no hero e no fim da página). */
function CreateButton({ className, onClick }: { className?: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={cn(pillDark, className)}>
      Criar a agenda da minha escola <ArrowRight size={18} />
    </button>
  )
}

function Brand() {
  return (
    <span className="flex items-center gap-2.5 text-lg font-semibold tracking-tight text-(--theme-text-900)">
      <Logo className="size-8" />
      Cronogramas
    </span>
  )
}

/* ---------- Header ---------- */

/** Header fixo no topo da rolagem: o logo e, à direita, "Entrar" (texto) e o botão em pílula. */
function Nav({ onCreate, onOpenApp, onSignIn }: Props & { onOpenApp?: () => void; onSignIn?: () => void }) {
  return (
    <header className="sticky top-0 z-40 bg-white/80 backdrop-blur-md">
      <div className={cn(container, 'flex h-18 items-center justify-between gap-4')}>
        <Brand />
        <div className="flex items-center gap-1 sm:gap-3">
          {onSignIn && (
            <button
              type="button"
              onClick={onSignIn}
              className="cursor-pointer rounded-full px-4 py-2 text-[15px] font-medium text-(--theme-text-700) outline-none hover:text-(--theme-text-900) focus-visible:ring-2 focus-visible:ring-slate-400"
            >
              Entrar
            </button>
          )}
          {onOpenApp ? (
            <button type="button" onClick={onOpenApp} className={cn(pillDark, 'min-h-10 px-5 text-[15px]')}>
              Abrir o app
            </button>
          ) : (
            <button type="button" onClick={onCreate} className={cn(pillDark, 'min-h-10 px-5 text-[15px]')}>
              Começar
            </button>
          )}
        </div>
      </div>
    </header>
  )
}

/* ---------- Hero ---------- */

function Hero({ onCreate }: Props) {
  return (
    <section className={cn(container, 'pt-14 pb-16 text-center sm:pt-24 sm:pb-20')}>
      {/* Pílula de novidade: leva ao bloco do link do professor. */}
      <a
        href="#link-do-professor"
        className="group inline-flex items-center gap-2 rounded-full bg-neutral-100 py-1.5 pr-3 pl-1.5 text-sm font-medium text-(--theme-text-700) outline-none transition hover:bg-neutral-200/70 focus-visible:ring-2 focus-visible:ring-slate-400"
      >
        <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold shadow-sm">Novo</span>
        O link do dia de cada professor
        <ArrowUpRight
          size={15}
          className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
        />
      </a>
      <h1 className="mx-auto mt-8 max-w-5xl text-5xl leading-[0.95] font-semibold tracking-tighter text-balance sm:text-7xl lg:text-8xl">
        Marque aulas <Em>sem</Em> planilha e sem print.
      </h1>
      <p className="mx-auto mt-7 max-w-xl text-lg leading-relaxed text-pretty text-(--theme-text-600) sm:text-xl">
        Reposição, aula extra, reforço: veja na hora quais professores estão livres, agende em poucos cliques e cada um
        recebe as aulas do dia, sempre atualizadas.
      </p>
      <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <CreateButton onClick={onCreate} />
        <a href="#como-funciona" className={pillLight}>
          Ver como funciona
        </a>
      </div>
      <p className="mt-5 text-sm text-(--theme-text-500)">{START_NOTE}</p>
    </section>
  )
}

/* ---------- Faixa dos tipos de aula ---------- */

/** Os tipos de aula, rolando devagar numa faixa (para em "reduzir movimento"). */
function CategoryStrip() {
  const items = [
    ...Object.values(PREVIEW_CATEGORIES),
    { name: 'Monitoria', color: '#f9a8d4' },
    { name: 'Recuperação', color: '#67e8f9' },
  ]
  const row = (hidden?: boolean) => (
    <ul aria-hidden={hidden} className="flex shrink-0 gap-3 pr-3">
      {items.map((c) => (
        <li
          key={c.name}
          className="flex items-center gap-2.5 rounded-full bg-neutral-100 px-5 py-3 text-base font-medium whitespace-nowrap text-(--theme-text-700)"
        >
          <span className="size-3 rounded-full" style={{ backgroundColor: c.color }} />
          {c.name}
        </li>
      ))}
    </ul>
  )
  return (
    <section aria-label="Tipos de aula" className="pb-16 sm:pb-24">
      <p className="mb-6 text-center text-sm font-medium text-(--theme-text-500)">
        Um lugar só para todos os tipos de aula da escola
      </p>
      {/* Duas cópias lado a lado: a faixa anda metade da largura e recomeça sem emenda. */}
      <div className="flex overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_10%,black_90%,transparent)]">
        <div className="landing-marquee flex shrink-0">
          {row()}
          {row(true)}
        </div>
      </div>
    </section>
  )
}

/* ---------- Prévia do app ---------- */

/** A prévia interativa do app, num painel cinza largo. */
function PreviewBlock() {
  return (
    <section className={cn(container, 'max-w-7xl')}>
      <div className={cn(softPanel, 'px-3 pt-10 pb-3 sm:px-8 sm:pt-14 sm:pb-8')}>
        <div className="mx-auto max-w-2xl px-3 text-center">
          <BlockTitle>
            Todos os professores, <Em>numa</Em> tela.
          </BlockTitle>
          <p className="mt-5 text-lg text-pretty text-(--theme-text-600)">
            A agenda mostra, dia a dia, o que está livre e o que já está agendado. Experimente: filtre a agenda ou abra
            Professores e troque pelas bolinhas.
          </p>
        </div>
        <AppPreview />
      </div>
    </section>
  )
}

const PREVIEW_DAYS = DAYS.slice(0, 5)
/** Das 08:00 às 15:00. */
const PREVIEW_START = 8 * 60
const PREVIEW_END = 15 * 60
/** Altura de uma linha de 30 min na prévia, em px. */
const ROW = 42

type PreviewCategory = { name: string; color: string }
/** `[início, fim, categoria]`, em linhas de 30 min a partir das 08:00. */
type PreviewSlot = [start: number, end: number, category: string]
type PreviewSchedule = {
  name: string
  /** Um item por dia (segunda a sexta). */
  days: PreviewSlot[][]
}

/** Os tipos de aula da prévia (as categorias do app), nos tons 300 do Tailwind. */
const PREVIEW_CATEGORIES: Record<string, PreviewCategory> = {
  reposicao: { name: 'Reposição', color: '#93c5fd' },
  extra: { name: 'Aula extra', color: '#c4b5fd' },
  reforco: { name: 'Reforço', color: '#86efac' },
  plantao: { name: 'Plantão de dúvidas', color: '#fde047' },
  planejamento: { name: 'Planejamento', color: '#fdba74' },
  intervalo: { name: 'Intervalo', color: '#cbd5e1' },
}
/** Os que se agendam (aparecem na agenda); planejamento e intervalo, não. */
const BOOKABLE = new Set(['reposicao', 'extra', 'reforco', 'plantao'])

const PREVIEW_SCHEDULES: PreviewSchedule[] = [
  {
    name: 'Ana Souza',
    days: [
      [
        [0, 2, 'planejamento'],
        [2, 4, 'reposicao'],
        [4, 6, 'reforco'],
        [8, 10, 'intervalo'],
        [10, 12, 'plantao'],
      ],
      [
        [0, 2, 'reforco'],
        [2, 4, 'extra'],
        [8, 10, 'intervalo'],
        [10, 13, 'planejamento'],
      ],
      [
        [1, 3, 'reposicao'],
        [3, 6, 'reforco'],
        [8, 10, 'intervalo'],
        [10, 12, 'extra'],
      ],
      [
        [0, 3, 'planejamento'],
        [4, 6, 'reposicao'],
        [8, 10, 'intervalo'],
        [10, 12, 'plantao'],
      ],
      [
        [0, 2, 'extra'],
        [2, 4, 'reposicao'],
        [8, 10, 'intervalo'],
        [10, 13, 'reforco'],
      ],
    ],
  },
  {
    name: 'Bruno Lima',
    days: [
      [
        [0, 2, 'extra'],
        [2, 4, 'planejamento'],
        [8, 10, 'intervalo'],
        [10, 12, 'reposicao'],
      ],
      [
        [1, 3, 'reposicao'],
        [3, 5, 'plantao'],
        [8, 10, 'intervalo'],
        [10, 13, 'reforco'],
      ],
      [
        [0, 2, 'reforco'],
        [2, 5, 'planejamento'],
        [8, 10, 'intervalo'],
        [11, 13, 'extra'],
      ],
      [
        [0, 2, 'reposicao'],
        [2, 4, 'extra'],
        [8, 10, 'intervalo'],
        [10, 12, 'reforco'],
      ],
      [
        [1, 3, 'plantao'],
        [3, 5, 'reposicao'],
        [8, 10, 'intervalo'],
        [10, 12, 'planejamento'],
      ],
    ],
  },
  {
    name: 'Carla Dias',
    days: [
      [
        [0, 2, 'reforco'],
        [2, 4, 'reposicao'],
        [8, 10, 'intervalo'],
        [10, 12, 'extra'],
      ],
      [
        [0, 3, 'planejamento'],
        [4, 6, 'reposicao'],
        [8, 10, 'intervalo'],
        [10, 12, 'plantao'],
      ],
      [
        [0, 2, 'extra'],
        [2, 4, 'reforco'],
        [8, 10, 'intervalo'],
        [10, 13, 'reposicao'],
      ],
      [
        [1, 3, 'plantao'],
        [3, 5, 'reforco'],
        [8, 10, 'intervalo'],
        [10, 12, 'planejamento'],
      ],
      [
        [0, 2, 'reposicao'],
        [2, 4, 'extra'],
        [8, 10, 'intervalo'],
        [10, 12, 'reforco'],
      ],
    ],
  },
]

/** Linha de 30 min (a partir das 08:00) → minutos do dia. */
const rowMinutes = (row: number) => PREVIEW_START + row * STEP
/** Linhas da grade: o início de cada meia hora. */
const PREVIEW_ROWS = Array.from({ length: (PREVIEW_END - PREVIEW_START) / STEP }, (_, i) => rowMinutes(i))

/** Altura das prévias (agenda e grade): cabeçalho dos dias, as linhas e as abas embaixo, para não mudar ao trocar. */
const PREVIEW_HEIGHT = 37 + PREVIEW_ROWS.length * ROW + 38

type PreviewStatus = 'all' | 'free' | 'booked'
type PreviewFilter = { status: PreviewStatus; teachers: number[]; categories: string[] }
const NO_PREVIEW_FILTER: PreviewFilter = { status: 'all', teachers: [], categories: [] }

/** Painel ao lado do card (filtros na agenda, "Mais detalhes" na grade): abre e fecha animando a largura, como no app. */
function PreviewSidePanel({ open, label, children }: { open: boolean; label: string; children: ReactNode }) {
  const reduceMotion = useReducedMotion()
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          key={label}
          className="hidden shrink-0 overflow-clip [overflow-clip-margin:4px] lg:flex"
          initial={{ width: 0, marginLeft: -12, opacity: 0 }}
          animate={{ width: 288, marginLeft: 0, opacity: 1 }}
          exit={{ width: 0, marginLeft: -12, opacity: 0 }}
          transition={reduceMotion ? { duration: 0 } : { duration: 0.28, ease: [0.32, 0.72, 0, 1] }}
        >
          <aside
            aria-label={label}
            className={cn('theme-neutral flex w-72 shrink-0 flex-col overflow-hidden rounded-xl bg-white', panelShadow)}
            style={{ height: PREVIEW_HEIGHT }}
          >
            <h4 className="shrink-0 border-b border-(--theme-border-strong) py-2 text-center text-sm font-semibold text-(--theme-text-900)">
              {label}
            </h4>
            <div className="min-h-0 flex-1 overflow-hidden">{children}</div>
          </aside>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** Botão redondo do header da prévia (filtros, "Mais detalhes"): aberto, com o fundo branco. Só em telas largas. */
function PreviewHeaderButton({
  label,
  pressed,
  onClick,
  dot = false,
  children,
}: {
  label: string
  pressed: boolean
  onClick: () => void
  dot?: boolean
  children: ReactNode
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        'relative hidden size-9 cursor-pointer place-items-center rounded-full outline-none hover:bg-white hover:text-(--theme-icon) focus-visible:ring-2 focus-visible:ring-(--theme-icon) lg:grid',
        pressed ? 'bg-white text-(--theme-icon)' : 'text-(--theme-text-500)',
      )}
    >
      {children}
      {dot && (
        <span
          aria-hidden
          className="absolute top-1.5 right-1.5 size-2 rounded-full bg-(--theme-accent) ring-2 ring-(--theme-bg)"
        />
      )}
    </button>
  )
}

/**
 * Prévia do app, com a mesma estrutura e o mesmo visual dele: a barra lateral (o logo e os ícones da agenda, dos
 * professores e das configurações) e, ao lado, a agenda ou a grade.
 * - Agenda (é por ela que a prévia começa): a semana de hoje, dia a dia, com os horários livres e os agendados; no
 *   header, o + do novo agendamento e o botão dos filtros, que abre o painel ao lado, com a situação, os professores e
 *   os tipos de aula (funcionam de verdade).
 * - Grade (o ícone dos professores abre a do primeiro): a semana do professor, com as bolinhas dos professores dentro
 *   do card, à esquerda (para trocar), as abas dos cenários embaixo e o "Mais detalhes".
 */
function AppPreview() {
  const [view, setView] = useState<'grid' | 'agenda'>('agenda')
  const [selected, setSelected] = useState(0)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [filter, setFilter] = useState<PreviewFilter>(NO_PREVIEW_FILTER)

  /** Um ícone da barra lateral, no estilo do app (o da tela aberta com o fundo branco). */
  const sideIcon = (label: string, icon: ReactNode, active: boolean, onClick?: () => void) =>
    onClick ? (
      <button
        type="button"
        title={label}
        aria-label={label}
        aria-pressed={active}
        onClick={onClick}
        className={cn(
          'grid size-9 shrink-0 cursor-pointer place-items-center rounded-full outline-none hover:bg-white hover:text-(--theme-icon) focus-visible:ring-2 focus-visible:ring-(--theme-icon)',
          active ? 'bg-white text-(--theme-icon)' : 'text-(--theme-text-500)',
        )}
      >
        {icon}
      </button>
    ) : (
      <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full text-(--theme-text-500)">
        {icon}
      </span>
    )

  return (
    <div className="relative mx-auto mt-16 text-left">
      {/* Moldura: a "janela" do navegador, com uma sombra longa para descolar do fundo. */}
      <div className="overflow-hidden rounded-2xl bg-white shadow-[0_30px_80px_-30px_rgb(15_23_42/0.35)] ring-1 ring-slate-900/10">
        <div className="flex items-center gap-1.5 border-b border-slate-200 bg-white px-5 py-3.5">
          <span className="size-2.5 rounded-full bg-slate-200" />
          <span className="size-2.5 rounded-full bg-slate-200" />
          <span className="size-2.5 rounded-full bg-slate-200" />
        </div>

        <div className="flex bg-(--theme-bg)">
          {/* Barra lateral */}
          <div className="flex w-15 shrink-0 flex-col items-center gap-3 p-3">
            <button
              type="button"
              title="Agenda"
              aria-label="Ver a agenda"
              onClick={() => setView('agenda')}
              className="shrink-0 cursor-pointer rounded-lg outline-none hover:opacity-85 focus-visible:ring-2 focus-visible:ring-(--theme-icon)"
            >
              <Logo className="size-9" />
            </button>
            {sideIcon('Agenda', <CalendarDays size={18} />, view === 'agenda', () => setView('agenda'))}
            {sideIcon('Professores', <Users size={18} />, view === 'grid', () => {
              setSelected(0)
              setView('grid')
            })}
            {sideIcon('Configurações', <Settings size={18} />, false)}
          </div>

          {view === 'agenda' ? (
            <AgendaPreview
              filter={filter}
              onFilterChange={setFilter}
              filtersOpen={filtersOpen}
              onToggleFilters={() => setFiltersOpen((open) => !open)}
            />
          ) : (
            <GridPreview
              schedule={PREVIEW_SCHEDULES[selected]}
              scheduleIndex={selected}
              onSelect={setSelected}
              detailsOpen={detailsOpen}
              onToggleDetails={() => setDetailsOpen((open) => !open)}
            />
          )}
        </div>
      </div>
    </div>
  )
}

/** Header da prévia (agenda e grade): o título no meio e, à direita, o botão do painel. */
function PreviewHeader({ title, end }: { title: string; end: ReactNode }) {
  return (
    <div className="-mr-3 grid min-h-15 grid-cols-[1fr_auto_1fr] items-center gap-2 p-3">
      <div />
      <h3 className="min-w-0 truncate px-1.5 py-0.5 text-center text-base font-semibold text-(--theme-text-900) sm:text-lg">
        {title}
      </h3>
      <div className="flex justify-end">{end}</div>
    </div>
  )
}

/* ---------- Prévia da grade ---------- */

/** Cenários da prévia, nas abas embaixo da grade (o primeiro é o principal, com a estrela). */
const PREVIEW_SCENARIOS = ['Grade do 1º semestre', 'Semana de provas']

/**
 * Prévia da grade de um professor: dentro do card, à esquerda, as bolinhas dos professores (trocam de grade) e, ao
 * lado, o cabeçalho dos dias, horários e aulas, com as abas dos cenários embaixo; ao lado do card, o "Mais detalhes"
 * (horas e atividades, por categoria ou por dia).
 */
function GridPreview({
  schedule,
  scheduleIndex,
  onSelect,
  detailsOpen,
  onToggleDetails,
}: {
  schedule: PreviewSchedule
  scheduleIndex: number
  onSelect: (index: number) => void
  detailsOpen: boolean
  onToggleDetails: () => void
}) {
  const [tab, setTab] = useState<'categories' | 'days'>('categories')
  const slots = schedule.days.flat()
  const byCategory = Object.entries(PREVIEW_CATEGORIES)
    .map(([key, category]) => ({
      ...category,
      minutes: slots.reduce((sum, [start, end, cat]) => (cat === key ? sum + (end - start) * STEP : sum), 0),
    }))
    .filter((c) => c.minutes > 0)
    .sort((a, b) => b.minutes - a.minutes)
  const total = byCategory.reduce((sum, c) => sum + c.minutes, 0)
  const byDay = schedule.days.map((own) => own.reduce((sum, [start, end]) => sum + (end - start) * STEP, 0))
  const busiest = Math.max(...byDay)

  return (
    <div className="flex min-w-0 flex-1 flex-col pr-3 pb-3">
      <PreviewHeader
        title={schedule.name}
        end={
          <PreviewHeaderButton
            label={detailsOpen ? 'Ocultar detalhes' : 'Mais detalhes'}
            pressed={detailsOpen}
            onClick={onToggleDetails}
          >
            <Info size={18} />
          </PreviewHeaderButton>
        }
      />
      <div className="flex min-w-0 gap-3">
        {/* O card: à esquerda, as bolinhas (na altura toda); ao lado, a grade e, embaixo só dela, as abas dos cenários. */}
        <div
          className={cn('theme-neutral flex min-w-0 flex-1 overflow-hidden rounded-xl bg-white', panelShadow)}
          style={{ height: PREVIEW_HEIGHT }}
        >
          <div className="flex w-14 shrink-0 flex-col items-center gap-3 border-r border-(--theme-border-strong) py-3.5">
            {PREVIEW_SCHEDULES.map((s, i) => (
              <button
                key={s.name}
                type="button"
                title={s.name}
                aria-label={`Ver a grade de ${s.name}`}
                aria-pressed={i === scheduleIndex}
                onClick={() => onSelect(i)}
                className={cn(
                  'grid size-8 shrink-0 cursor-pointer place-items-center rounded-full bg-white text-[11px] font-semibold text-(--theme-text-700) ring-1 ring-(--theme-border-strong) transition outline-none hover:ring-(--theme-icon)/60 focus-visible:ring-2 focus-visible:ring-(--theme-icon)',
                  i === scheduleIndex &&
                    'text-(--theme-text-900) ring-2 ring-(--theme-icon) ring-offset-2 ring-offset-white hover:ring-(--theme-icon)',
                )}
              >
                {initials(s.name)}
              </button>
            ))}
            <span
              aria-hidden
              className="grid size-8 shrink-0 place-items-center rounded-full border border-dashed border-(--theme-border-strong) text-(--theme-text-500)"
            >
              <Plus size={14} />
            </span>
          </div>
          <div aria-hidden className="flex min-w-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 overflow-x-auto">
              <div className="min-w-160">
                <div className="flex border-b border-(--theme-border-strong)">
                  <div className="w-14 shrink-0 border-r border-(--theme-border)" />
                  {PREVIEW_DAYS.map((d) => (
                    <div
                      key={d}
                      className="min-w-0 flex-1 border-r border-(--theme-border) py-2 text-center text-sm font-semibold text-(--theme-text-700) last:border-r-0"
                    >
                      {d}
                    </div>
                  ))}
                </div>
                <div className="flex">
                  <div className="w-14 shrink-0 border-r border-(--theme-border)">
                    {PREVIEW_ROWS.map((m) => (
                      <div
                        key={m}
                        className={cn(
                          'border-t pt-0.5 pr-1.5 text-right text-sm tabular-nums',
                          m % 60 === 0
                            ? 'border-(--theme-border-strong) font-medium text-(--theme-text-600)'
                            : 'border-transparent',
                        )}
                        style={{ height: ROW }}
                      >
                        {m % 60 === 0 && formatMinutes(m)}
                      </div>
                    ))}
                  </div>
                  {PREVIEW_DAYS.map((d, day) => (
                    <div key={d} className="relative min-w-0 flex-1 border-r border-(--theme-border) last:border-r-0">
                      {PREVIEW_ROWS.map((m) => (
                        <div
                          key={m}
                          className={cn(
                            'border-t',
                            m % 60 === 0
                              ? 'border-(--theme-border-strong)'
                              : 'border-dashed border-(--theme-border-soft)',
                          )}
                          style={{ height: ROW }}
                        />
                      ))}
                      {schedule.days[day].map(([start, end, cat]) => {
                        const category = PREVIEW_CATEGORIES[cat]
                        const compact = end - start === 1
                        const time = formatRange(rowMinutes(start), rowMinutes(end))
                        return (
                          <div
                            key={`${scheduleIndex}-${start}`}
                            className="absolute inset-x-px animate-[preview-in_200ms_ease-out] overflow-hidden rounded-md px-1.5 shadow-sm"
                            style={{
                              // (mesmo espaço do app: ver `geometry` em ActivityBlock)
                              top: start * ROW + 2,
                              height: (end - start) * ROW - 3,
                              backgroundColor: category.color,
                              color: contrastText(category.color),
                            }}
                          >
                            {compact ? (
                              <div className="flex h-full items-center gap-1.5 truncate text-sm leading-none">
                                <span className="truncate font-semibold">{category.name}</span>
                                <span className="shrink-0 text-xs opacity-80">{time}</span>
                              </div>
                            ) : (
                              <div className="flex h-full flex-col py-1 text-sm leading-tight">
                                <span className="truncate font-semibold">{category.name}</span>
                                <span className="truncate text-xs opacity-80">{time}</span>
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </div>
            {/* Abas dos cenários (como no app: a aberta com a linha de destaque em cima e o principal com a estrela). */}
            <div className="flex h-[38px] shrink-0 items-stretch border-t border-(--theme-border-strong) bg-white">
              {PREVIEW_SCENARIOS.map((name, i) => (
                <span
                  key={name}
                  className={cn(
                    '-mt-px flex shrink-0 items-center gap-1.5 border-t-2 border-r border-r-(--theme-border) py-2 pr-2 pl-3.5 text-sm',
                    i === 0
                      ? 'border-t-(--theme-accent) font-medium text-(--theme-text-900)'
                      : 'border-t-transparent text-(--theme-text-500)',
                  )}
                >
                  {i === 0 && <Star size={12} className="shrink-0 fill-current text-(--theme-accent)" />}
                  {name}
                  <ChevronDown size={14} className="text-(--theme-text-500)" />
                </span>
              ))}
              <span className="mx-1 grid size-7 shrink-0 place-items-center self-center text-(--theme-text-500)">
                <Plus size={16} />
              </span>
            </div>
          </div>
        </div>

        <PreviewSidePanel open={detailsOpen} label="Detalhes">
          <div className="p-4">
            <dl className="mb-5 grid grid-cols-2 gap-3">
              <div>
                <dt className="text-xs text-(--theme-text-500)">Horas</dt>
                <dd className="text-xl font-semibold text-(--theme-text-900) tabular-nums">{formatDuration(total)}</dd>
              </div>
              <div>
                <dt className="text-xs text-(--theme-text-500)">Atividades</dt>
                <dd className="text-xl font-semibold text-(--theme-text-900) tabular-nums">{slots.length}</dd>
              </div>
            </dl>
            <div role="tablist" aria-label="Resumo" className="mb-4 flex gap-4 border-b border-(--theme-border)">
              {(
                [
                  ['categories', 'Por categoria'],
                  ['days', 'Por dia'],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={tab === value}
                  onClick={() => setTab(value)}
                  className={cn(
                    '-mb-px cursor-pointer border-b-2 pb-2 text-xs font-medium outline-none transition-colors',
                    tab === value
                      ? 'border-(--theme-text-900) text-(--theme-text-900)'
                      : 'border-transparent text-(--theme-text-500) hover:text-(--theme-text-900)',
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            <ul className="space-y-3">
              {tab === 'categories'
                ? byCategory.map((c) => (
                    <li key={c.name}>
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <span className="flex min-w-0 items-center gap-2 text-(--theme-text-700)">
                          <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: c.color }} />
                          <span className="truncate">{c.name}</span>
                        </span>
                        <span className="shrink-0 font-medium text-(--theme-text-900) tabular-nums">
                          {formatDuration(c.minutes)}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full transition-[width] duration-300"
                          style={{ width: `${(c.minutes / total) * 100}%`, backgroundColor: c.color }}
                        />
                      </div>
                    </li>
                  ))
                : PREVIEW_DAYS.map((d, day) => (
                    <li key={d}>
                      <div className="flex items-baseline justify-between gap-2 text-sm">
                        <span className="truncate text-(--theme-text-700)">{d}</span>
                        <span className="shrink-0 font-medium text-(--theme-text-900) tabular-nums">
                          {formatDuration(byDay[day])}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="flex h-full gap-px transition-[width] duration-300"
                          style={{ width: `${(byDay[day] / busiest) * 100}%` }}
                        >
                          {schedule.days[day].map(([start, end, cat]) => (
                            <span
                              key={start}
                              className="h-full first:rounded-l-full last:rounded-r-full"
                              style={{ flexGrow: end - start, backgroundColor: PREVIEW_CATEGORIES[cat].color }}
                            />
                          ))}
                        </div>
                      </div>
                    </li>
                  ))}
            </ul>
          </div>
        </PreviewSidePanel>
      </div>
    </div>
  )
}

/* ---------- Prévia da agenda ---------- */

type PreviewBooking = { title: string; description?: string; mode: 'presencial' | 'online'; place: string }

/** Agendamentos da prévia: `professor-dia-linha` → o que foi agendado. */
const PREVIEW_BOOKINGS: Record<string, PreviewBooking> = {
  '0-0-2': { title: 'João Pedro · 7º A', description: 'Reposição de matemática', mode: 'presencial', place: 'Sala 4' },
  '1-0-0': { title: 'Lucas Martins · 3º EM', description: 'Aula extra de inglês', mode: 'presencial', place: 'Sala 2' },
  '2-0-2': { title: 'Beatriz Rocha · 9º B', mode: 'online', place: 'meet.google.com/kfp-qzta-wre' },
  '0-1-2': { title: 'Maria Clara · 8º A', description: 'Aula extra antes da prova', mode: 'online', place: 'Online' },
  '1-1-1': { title: 'Gabriel Nunes · 6º C', mode: 'presencial', place: 'Biblioteca' },
  '2-2-0': {
    title: 'Sofia Ribeiro · 1º EM',
    description: 'Revisão de física',
    mode: 'presencial',
    place: 'Laboratório',
  },
}

const STATUS_OPTIONS: { value: PreviewStatus; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'free', label: 'Livres' },
  { value: 'booked', label: 'Agendados' },
]

/**
 * Prévia da agenda, no visual do app: o título "Agenda" com o botão dos filtros e a semana de hoje, dia a dia, com os
 * horários livres ("Livre · tipo de aula") e os agendados (aluno, descrição e sala ou link). Ao lado, o painel dos
 * filtros (situação, professores e tipos de aula), que filtra a lista de verdade.
 */
function AgendaPreview({
  filter,
  onFilterChange,
  filtersOpen,
  onToggleFilters,
}: {
  filter: PreviewFilter
  onFilterChange: (filter: PreviewFilter) => void
  filtersOpen: boolean
  onToggleFilters: () => void
}) {
  const today = todayISO()
  const monday = weekOf(today).start
  const marked = filter.teachers.length + filter.categories.length + (filter.status === 'all' ? 0 : 1)
  const days = PREVIEW_DAYS.map((_, day) => {
    const date = addDays(monday, day)
    const rows = PREVIEW_SCHEDULES.flatMap((schedule, s) =>
      schedule.days[day]
        .filter(([, , cat]) => BOOKABLE.has(cat))
        .map(([start, end, cat]) => ({
          key: `${s}-${day}-${start}`,
          start,
          end,
          s,
          cat,
          schedule,
          category: PREVIEW_CATEGORIES[cat],
          booking: PREVIEW_BOOKINGS[`${s}-${day}-${start}`],
        })),
    )
      .filter(
        (r) =>
          (filter.status === 'all' || (filter.status === 'booked') === !!r.booking) &&
          (filter.teachers.length === 0 || filter.teachers.includes(r.s)) &&
          (filter.categories.length === 0 || filter.categories.includes(r.cat)),
      )
      .sort((a, b) => a.start - b.start || a.s - b.s)
    return { date, rows }
  }).filter((d) => d.rows.length > 0)

  const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item])

  return (
    <div className="flex min-w-0 flex-1 flex-col pr-3 pb-3">
      <PreviewHeader
        title="Agenda"
        end={
          // O + do novo agendamento (só para mostrar) e, à direita, os filtros.
          <div className="flex items-center gap-1">
            <span
              aria-hidden
              className="hidden size-9 place-items-center rounded-full text-(--theme-text-500) lg:grid"
              title="Novo agendamento"
            >
              <Plus size={20} />
            </span>
            <PreviewHeaderButton
              label={filtersOpen ? 'Ocultar filtros' : 'Filtros'}
              pressed={filtersOpen}
              onClick={onToggleFilters}
              dot={marked > 0}
            >
              <SlidersHorizontal size={18} />
            </PreviewHeaderButton>
          </div>
        }
      />
      <div className="flex min-w-0 gap-3">
        <div
          aria-hidden
          className={cn('theme-neutral min-w-0 flex-1 overflow-hidden rounded-xl bg-white', panelShadow)}
          style={{ height: PREVIEW_HEIGHT }}
        >
          {days.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-(--theme-text-500)">
              Nenhum horário com esses filtros nessas datas.
            </p>
          ) : (
            <ol>
              {days.map((day, i) => {
                const booked = day.rows.filter((r) => r.booking).length
                return (
                  <li key={day.date} className={cn(i > 0 && 'border-t border-(--theme-border-strong)')}>
                    <h4 className="flex items-center gap-2 border-b border-(--theme-border-strong) px-4 py-2 text-sm font-semibold text-(--theme-text-800)">
                      <span className="truncate first-letter:uppercase">{formatDateLong(day.date)}</span>
                      {day.date === today && (
                        <span className="shrink-0 rounded-full bg-(--theme-accent) px-2 py-0.5 text-[11px] font-semibold text-white">
                          Hoje
                        </span>
                      )}
                      <span className="ml-auto shrink-0 text-xs font-normal text-(--theme-text-500)">
                        {day.rows.length} {day.rows.length === 1 ? 'horário' : 'horários'}
                        {booked > 0 && ` · ${booked} ${booked === 1 ? 'agendado' : 'agendados'}`}
                      </span>
                    </h4>
                    <ul>
                      {day.rows.map((r) => (
                        <li key={r.key} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                          <span className="w-24 shrink-0 text-(--theme-text-700) tabular-nums max-sm:hidden">
                            {formatRange(rowMinutes(r.start), rowMinutes(r.end))}
                          </span>
                          <span className="flex w-32 shrink-0 items-center gap-2 text-(--theme-text-700) sm:w-36">
                            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-white text-[10px] font-semibold ring-1 ring-(--theme-border-strong)">
                              {initials(r.schedule.name)}
                            </span>
                            <span className="min-w-0">
                              <span className="block tabular-nums sm:hidden">
                                {formatRange(rowMinutes(r.start), rowMinutes(r.end))}
                              </span>
                              <span className="block truncate max-sm:text-(--theme-text-500)">{r.schedule.name}</span>
                            </span>
                          </span>
                          <span
                            className="min-h-9 w-1 shrink-0 self-stretch rounded-full"
                            style={{ backgroundColor: r.category.color }}
                          />
                          {r.booking ? (
                            <span className="min-w-0 flex-1">
                              <span className="block truncate font-medium text-(--theme-text-900)">
                                {r.booking.title}
                              </span>
                              {r.booking.description && (
                                <span className="block truncate text-(--theme-text-600)">{r.booking.description}</span>
                              )}
                              <span className="flex min-w-0 items-center gap-1.5 text-(--theme-text-500)">
                                {r.booking.mode === 'presencial' ? (
                                  <MapPin size={16} className="shrink-0" />
                                ) : (
                                  <Video size={16} className="shrink-0" />
                                )}
                                <span className="truncate">{r.booking.place}</span>
                              </span>
                            </span>
                          ) : (
                            <span className="min-w-0 flex-1 truncate text-(--theme-text-500)">
                              Livre <span className="text-(--theme-text-400)">· {r.category.name}</span>
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </li>
                )
              })}
            </ol>
          )}
        </div>

        <PreviewSidePanel open={filtersOpen} label="Filtros">
          <PreviewFilterSection title="Período">
            <span className="flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-medium text-(--theme-text-700) ring-1 ring-slate-200">
              <CalendarDays size={16} className="text-(--theme-icon)" /> Esta semana
            </span>
          </PreviewFilterSection>
          <PreviewFilterSection title="Situação">
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
              {STATUS_OPTIONS.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  aria-pressed={filter.status === o.value}
                  onClick={() => onFilterChange({ ...filter, status: o.value })}
                  className={cn(
                    'h-8 min-w-0 cursor-pointer truncate rounded-md px-1 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-(--theme-accent)',
                    filter.status === o.value
                      ? 'bg-white text-(--theme-text-900) shadow-sm'
                      : 'text-(--theme-text-500) hover:text-(--theme-text-900)',
                  )}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </PreviewFilterSection>
          <PreviewFilterSection title="Professores">
            {PREVIEW_SCHEDULES.map((s, i) => (
              <PreviewCheckRow
                key={s.name}
                checked={filter.teachers.includes(i)}
                onClick={() => onFilterChange({ ...filter, teachers: toggle(filter.teachers, i) })}
              >
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-slate-100 text-[10px] font-semibold text-(--theme-text-600)">
                  {initials(s.name)}
                </span>
                <span className="truncate">{s.name}</span>
              </PreviewCheckRow>
            ))}
          </PreviewFilterSection>
          <PreviewFilterSection title="Tipos de aula">
            {[...BOOKABLE].map((key) => (
              <PreviewCheckRow
                key={key}
                checked={filter.categories.includes(key)}
                onClick={() => onFilterChange({ ...filter, categories: toggle(filter.categories, key) })}
              >
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: PREVIEW_CATEGORIES[key].color }}
                />
                <span className="truncate">{PREVIEW_CATEGORIES[key].name}</span>
              </PreviewCheckRow>
            ))}
          </PreviewFilterSection>
        </PreviewSidePanel>
      </div>
    </div>
  )
}

/** Uma seção do painel dos filtros da prévia: o título em maiúsculas e o conteúdo. */
function PreviewFilterSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-b border-(--theme-border) p-4 last:border-b-0">
      <h5 className="mb-2 text-xs font-semibold tracking-wide text-(--theme-text-500) uppercase">{title}</h5>
      <div className="-mx-2 px-2">{children}</div>
    </section>
  )
}

/** Um item marcável dos filtros da prévia (professor ou tipo de aula). */
function PreviewCheckRow({
  checked,
  onClick,
  children,
}: {
  checked: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={onClick}
      className="-mx-2 flex h-9 w-[calc(100%+1rem)] cursor-pointer items-center gap-2.5 rounded-lg px-2 text-left text-sm text-(--theme-text-800) outline-none hover:bg-slate-100 focus-visible:bg-slate-100"
    >
      <span
        aria-hidden
        className={cn(
          'grid size-4 shrink-0 place-items-center rounded border transition-colors',
          checked ? 'border-(--theme-accent) bg-(--theme-accent) text-white' : 'border-slate-300 bg-white',
        )}
      >
        {checked && <Check size={12} strokeWidth={3} />}
      </span>
      {children}
    </button>
  )
}

/* ---------- Os três passos ---------- */

/**
 * Um bloco dos passos: num painel cinza, o selo, o título e a frase de um lado e a interface (cards do app) do outro,
 * alternando o lado a cada bloco.
 */
function StepBlock({
  id,
  label,
  title,
  text,
  flip = false,
  children,
}: {
  id?: string
  label: string
  title: ReactNode
  text: ReactNode
  flip?: boolean
  children: ReactNode
}) {
  return (
    <div
      id={id}
      className={cn(softPanel, 'grid scroll-mt-24 items-center gap-10 p-8 sm:p-12 lg:grid-cols-2 lg:gap-16 lg:p-16')}
    >
      <div className={cn(flip && 'lg:order-2')}>
        <p className="text-sm font-semibold text-(--theme-text-500)">{label}</p>
        <BlockTitle className="mt-3 lg:text-5xl">{title}</BlockTitle>
        <p className="mt-5 max-w-md text-lg leading-relaxed text-pretty text-(--theme-text-600)">{text}</p>
      </div>
      <div className={cn('flex justify-center', flip && 'lg:order-1')}>{children}</div>
    </div>
  )
}

/** Os três passos: a grade de cada professor, o agendamento e o link do professor. */
function Steps() {
  return (
    <section id="como-funciona" className={cn(container, 'max-w-7xl scroll-mt-20 space-y-6 pt-24 sm:pt-32')}>
      <div className="mx-auto mb-14 max-w-3xl text-center">
        <BlockTitle>
          Três passos. <Em>Nenhum</Em> print.
        </BlockTitle>
      </div>
      <StepBlock
        label="Uma vez"
        title="Monte a grade de cada professor."
        text="Os dias e horários de cada um, separados por tipo de aula, cada tipo com a sua cor. Depois é só agendar."
      >
        <WeekCard />
      </StepBlock>
      <StepBlock
        flip
        label="Na hora"
        title={
          <>
            Agende em <Em>segundos</Em>.
          </>
        }
        text="Clique no horário livre, coloque o nome do aluno e pronto. Presencial, com a sala, ou online, com o link."
      >
        <BookingCard />
      </StepBlock>
      <StepBlock
        id="link-do-professor"
        label="Todo dia"
        title="O dia de cada professor, num link."
        text="Cada professor abre o link no celular, sem login, e vê as aulas do dia. Remarcou? O link já mostra."
      >
        <TeacherLinks />
      </StepBlock>
    </section>
  )
}

/** A semana de um professor, em miniatura: os blocos coloridos e a legenda. */
function WeekCard() {
  const schedule = PREVIEW_SCHEDULES[0]
  const rows = (PREVIEW_END - PREVIEW_START) / STEP
  return (
    <div aria-hidden className={cn(uiCard, 'w-full max-w-md p-5')}>
      <div className="flex items-center gap-3">
        <span className="grid size-9 place-items-center rounded-full bg-white text-xs font-semibold ring-2 ring-slate-900 ring-offset-2">
          {initials(schedule.name)}
        </span>
        <div>
          <p className="text-sm font-semibold">{schedule.name}</p>
          <p className="text-xs text-(--theme-text-500)">Grade da semana</p>
        </div>
      </div>
      <div className="mt-5 grid grid-cols-5 gap-1.5">
        {PREVIEW_DAYS.map((d, day) => (
          <div key={d}>
            <p className="mb-1.5 text-center text-xs font-semibold text-(--theme-text-500)">{d}</p>
            <div className="relative rounded-lg bg-neutral-50" style={{ height: rows * 12 }}>
              {schedule.days[day].map(([start, end, cat]) => (
                <span
                  key={start}
                  className="absolute inset-x-0.5 rounded-md"
                  style={{
                    top: start * 12 + 1,
                    height: (end - start) * 12 - 2,
                    backgroundColor: PREVIEW_CATEGORIES[cat].color,
                  }}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
      <ul className="mt-5 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-(--theme-text-600)">
        {Object.entries(PREVIEW_CATEGORIES)
          .filter(([key]) => BOOKABLE.has(key))
          .map(([key, c]) => (
            <li key={key} className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-full" style={{ backgroundColor: c.color }} />
              {c.name}
            </li>
          ))}
      </ul>
    </div>
  )
}

/**
 * O agendamento, de verdade: o card "Novo agendamento" (aluno, professor, tipo, horário e sala) com Agendar; agendado,
 * vira o comprovante (e "Desfazer" volta).
 */
function BookingCard() {
  const [booked, setBooked] = useState(false)
  const reduceMotion = useReducedMotion()
  const category = PREVIEW_CATEGORIES.reposicao
  const rows: { label: string; value: ReactNode }[] = [
    { label: 'Aluno', value: 'João Pedro · 7º A' },
    {
      label: 'Professor',
      value: (
        <span className="flex items-center gap-2">
          <span className="grid size-6 place-items-center rounded-full bg-white text-[10px] font-semibold ring-1 ring-slate-300">
            {initials(PREVIEW_SCHEDULES[0].name)}
          </span>
          {PREVIEW_SCHEDULES[0].name}
        </span>
      ),
    },
    {
      label: 'Tipo',
      value: (
        <span className="flex items-center gap-2">
          <span className="size-2.5 rounded-full" style={{ backgroundColor: category.color }} />
          {category.name}
        </span>
      ),
    },
    { label: 'Quando', value: 'Terça, 10:00 – 11:00' },
    {
      label: 'Onde',
      value: (
        <span className="flex items-center gap-1.5">
          <MapPin size={14} className="text-(--theme-text-500)" /> Sala 4
        </span>
      ),
    },
  ]
  return (
    <div className="w-full max-w-sm">
      <AnimatePresence mode="wait" initial={false}>
        {booked ? (
          <motion.div
            key="booked"
            initial={reduceMotion ? false : { opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={reduceMotion ? undefined : { opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            className={cn(uiCard, 'p-6 text-center')}
          >
            <span className="mx-auto grid size-12 place-items-center rounded-full bg-green-100 text-green-700">
              <Check size={24} strokeWidth={2.5} />
            </span>
            <p className="mt-4 text-lg font-semibold">Agendado</p>
            <p className="mt-1 text-sm text-(--theme-text-500)">João Pedro · Terça, 10:00 · Sala 4</p>
            <div className="mt-5 flex items-center gap-2 rounded-xl bg-neutral-50 px-4 py-3 text-left text-sm">
              <Link2 size={16} className="shrink-0 text-(--theme-text-500)" />
              <span className="min-w-0 flex-1 text-(--theme-text-700)">
                Já aparece no link da {PREVIEW_SCHEDULES[0].name.split(' ')[0]}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setBooked(false)}
              className="mt-5 cursor-pointer text-sm font-medium text-(--theme-text-500) underline-offset-4 outline-none hover:text-(--theme-text-900) hover:underline focus-visible:ring-2 focus-visible:ring-slate-400"
            >
              Desfazer
            </button>
          </motion.div>
        ) : (
          <motion.div
            key="form"
            initial={reduceMotion ? false : { opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={reduceMotion ? undefined : { opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            className={cn(uiCard, 'p-6')}
          >
            <p className="text-base font-semibold">Novo agendamento</p>
            <dl className="mt-4 divide-y divide-slate-900/5">
              {rows.map((r) => (
                <div key={r.label} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                  <dt className="text-(--theme-text-500)">{r.label}</dt>
                  <dd className="font-medium text-(--theme-text-900)">{r.value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <span className={cn(pillLight, 'min-h-11 cursor-default text-sm')}>Cancelar</span>
              <button type="button" onClick={() => setBooked(true)} className={cn(pillDark, 'min-h-11 text-sm')}>
                Agendar
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/** O dia de hoje no link do professor (o celular) e, atrás, os links de cada professor. */
const TEACHER_TODAY: { time: string; title: string; category: string; place: string; mode: 'presencial' | 'online' }[] =
  [
    { time: '09:00 – 10:00', title: 'João Pedro · 7º A', category: 'reposicao', place: 'Sala 4', mode: 'presencial' },
    { time: '10:00 – 11:00', title: 'Maria Clara · 8º A', category: 'reforco', place: 'Online', mode: 'online' },
    {
      time: '13:00 – 14:00',
      title: 'Plantão de dúvidas',
      category: 'plantao',
      place: 'Biblioteca',
      mode: 'presencial',
    },
  ]

function TeacherLinks() {
  return (
    <div aria-hidden className="relative w-full max-w-md">
      {/* Os links de cada professor (como o "Compartilhar" do app). */}
      <div className={cn(uiCard, 'p-5 sm:mr-24')}>
        <p className="text-sm font-semibold">Links dos professores</p>
        <ul className="mt-3 space-y-1">
          {PREVIEW_SCHEDULES.map((s, i) => (
            <li key={s.name} className="flex items-center gap-3 rounded-xl px-2 py-2 text-sm odd:bg-neutral-50">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-white text-[10px] font-semibold ring-1 ring-slate-300">
                {initials(s.name)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{s.name}</span>
                <span className="block text-xs text-(--theme-text-500)">{3 - i} aulas hoje</span>
              </span>
              <Copy size={15} className="shrink-0 text-(--theme-text-400)" />
            </li>
          ))}
        </ul>
      </div>
      {/* O celular do professor, com o link aberto, por cima. */}
      <div className="relative mx-auto -mt-10 w-60 sm:absolute sm:-right-2 sm:-bottom-16 sm:mt-0">
        <div className="rounded-[2.2rem] bg-slate-900 p-2.5 shadow-[0_30px_60px_-20px_rgb(15_23_42/0.5)]">
          <div className="overflow-hidden rounded-[1.8rem] bg-neutral-100">
            <p className="px-4 pt-5 pb-2 text-center text-sm font-semibold">{PREVIEW_SCHEDULES[0].name}</p>
            <div className="mx-2 mb-2 rounded-2xl bg-white pb-1">
              <p className="flex items-center gap-2 border-b border-slate-900/5 px-3.5 py-2 text-xs font-semibold">
                Hoje
                <span className="ml-auto font-normal text-(--theme-text-500)">{TEACHER_TODAY.length} aulas</span>
              </p>
              <ul>
                {TEACHER_TODAY.map((item) => (
                  <li key={item.time} className="flex gap-2.5 px-3.5 py-2 text-xs">
                    <span
                      className="w-1 shrink-0 self-stretch rounded-full"
                      style={{ backgroundColor: PREVIEW_CATEGORIES[item.category].color }}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[11px] text-(--theme-text-500) tabular-nums">{item.time}</span>
                      <span className="block truncate font-medium">{item.title}</span>
                      <span className="flex items-center gap-1 text-(--theme-text-500)">
                        {item.mode === 'presencial' ? <MapPin size={12} /> : <Video size={12} />}
                        {item.place}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex justify-around bg-white pt-2 pb-3 text-[10px] font-medium text-(--theme-text-500)">
              <span className="flex flex-col items-center gap-0.5 text-(--theme-text-900)">
                <CalendarDays size={16} /> Agenda
              </span>
              <span className="flex flex-col items-center gap-0.5">
                <Layers size={16} /> Cronograma
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ---------- A pergunta do WhatsApp ---------- */

/** A pergunta que chega todo dia e a resposta, agora, em segundos. */
function Question() {
  return (
    <section className={cn(container, 'py-28 text-center sm:py-40')}>
      <p className="text-sm font-semibold text-(--theme-text-500)">Chegou no WhatsApp da recepção</p>
      <p className="mx-auto mt-6 max-w-4xl text-4xl leading-tight font-semibold tracking-tighter text-balance sm:text-6xl">
        “O João faltou ontem. <Em>Quando</Em> ele pode repor?”
      </p>
      <p className="mx-auto mt-8 max-w-xl text-lg text-pretty text-(--theme-text-600)">
        Antes: abrir a planilha, procurar quem tem horário, passar opções e torcer. Agora: filtrar por professor, ver os
        livres e responder em segundos.
      </p>
    </section>
  )
}

/* ---------- Recursos ---------- */

const FEATURES: { icon: ReactNode; title: string; text: string }[] = [
  {
    icon: <CalendarCheck size={20} />,
    title: 'Nenhum aluno no mesmo horário',
    text: 'O que está agendado sai dos livres. Você vê o dia de cada professor antes de confirmar.',
  },
  {
    icon: <Tags size={20} />,
    title: 'Cada tipo de aula com a sua cor',
    text: 'Reposição, aula extra, reforço, plantão de dúvidas: leia a semana num olhar.',
  },
  {
    icon: <Video size={20} />,
    title: 'Presencial ou online',
    text: 'A sala ou o link da aula no agendamento: você e o professor sabem onde e quando.',
  },
  { icon: <Undo2 size={20} />, title: 'Errou? Desfaz.', text: 'Excluiu uma aula sem querer? Um Ctrl+Z volta atrás.' },
  {
    icon: <Smartphone size={20} />,
    title: 'Na recepção ou no celular',
    text: firebaseEnabled
      ? 'No computador da recepção ou no celular. Tudo fica salvo na conta da escola.'
      : 'No computador da recepção ou no celular, direto no navegador.',
  },
  {
    icon: <Printer size={20} />,
    title: 'Quer a grade no mural? Imprime.',
    text: 'A grade semanal de cada professor numa folha A4, com a legenda das cores.',
  },
]

/** Os recursos, sem cards: ícone, título e frase, em três colunas. */
function Features() {
  return (
    <section id="recursos" className={cn(container, 'scroll-mt-20 border-t border-slate-900/10 py-24 sm:py-32')}>
      <BlockTitle className="max-w-2xl">
        O que a recepção <Em>precisa</Em>, e nada mais.
      </BlockTitle>
      <ul className="mt-16 grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((f) => (
          <li key={f.title}>
            <span className="grid size-11 place-items-center rounded-full bg-neutral-100 text-(--theme-text-900)">
              {f.icon}
            </span>
            <h3 className="mt-5 text-lg font-semibold tracking-tight">{f.title}</h3>
            <p className="mt-2 leading-relaxed text-pretty text-(--theme-text-600)">{f.text}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}

/* ---------- Perguntas frequentes ---------- */

const FAQ: { question: string; answer: string }[] = [
  {
    question: 'Preciso instalar alguma coisa?',
    answer: firebaseEnabled
      ? 'Não. Funciona no navegador, no computador e no celular. É só entrar com uma conta Google.'
      : 'Não. Funciona no navegador, no computador e no celular.',
  },
  {
    question: 'Os professores precisam criar conta?',
    answer: 'Não. Eles recebem um link e abrem direto, só para ver as próprias aulas.',
  },
  {
    question: 'E se eu remarcar uma reposição depois de mandar o link?',
    answer: 'O link se atualiza sozinho. O professor sempre vê a agenda mais recente.',
  },
]

/** Perguntas frequentes: o título à esquerda e as perguntas à direita, abrindo uma de cada vez. */
function Faq() {
  const [open, setOpen] = useState<string | null>(FAQ[0].question)
  const reduceMotion = useReducedMotion()
  return (
    <section id="perguntas" className={cn(container, 'grid scroll-mt-20 gap-10 pb-24 sm:pb-32 lg:grid-cols-[2fr_3fr]')}>
      <BlockTitle className="lg:text-5xl">
        Ficou alguma <Em>dúvida</Em>?
      </BlockTitle>
      <ul className="divide-y divide-slate-900/10 border-y border-slate-900/10">
        {FAQ.map(({ question, answer }) => {
          const expanded = open === question
          return (
            <li key={question}>
              <button
                type="button"
                onClick={() => setOpen(expanded ? null : question)}
                aria-expanded={expanded}
                className="flex w-full cursor-pointer items-center gap-4 py-6 text-left text-lg font-semibold tracking-tight outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
              >
                <span className="min-w-0 flex-1">{question}</span>
                <span
                  className={cn(
                    'grid size-8 shrink-0 place-items-center rounded-full bg-neutral-100 transition-transform',
                    expanded && 'rotate-45',
                  )}
                >
                  <Plus size={16} />
                </span>
              </button>
              <AnimatePresence initial={false}>
                {expanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={reduceMotion ? { duration: 0 } : { duration: 0.2, ease: 'easeOut' }}
                    className="overflow-hidden"
                  >
                    <p className="pb-6 text-lg leading-relaxed text-pretty text-(--theme-text-600)">{answer}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/* ---------- Chamada final e rodapé ---------- */

function FinalCta({ onCreate }: Props) {
  return (
    <section className={cn(container, 'max-w-7xl pb-6')}>
      <div className={cn(softPanel, 'px-6 py-20 text-center sm:px-12 sm:py-28')}>
        <BlockTitle className="mx-auto max-w-4xl">
          A próxima reposição, marcada em <Em>segundos</Em>.
        </BlockTitle>
        <p className="mx-auto mt-6 max-w-xl text-lg leading-relaxed text-pretty text-(--theme-text-600)">
          Troque a planilha e os prints por uma agenda que mostra os horários livres dos professores e avisa cada um
          sozinha.
        </p>
        <div className="mt-10 flex justify-center">
          <CreateButton onClick={onCreate} />
        </div>
        <p className="mt-5 text-sm text-(--theme-text-500)">{START_NOTE}</p>
      </div>
    </section>
  )
}

function Footer() {
  return (
    <footer
      className={cn(
        container,
        'flex flex-col items-center justify-between gap-4 py-10 text-sm text-(--theme-text-500) sm:flex-row',
      )}
    >
      <Brand />
      <nav aria-label="Atalhos" className="flex gap-6">
        <a href="#como-funciona" className="hover:text-(--theme-text-900)">
          Como funciona
        </a>
        <a href="#recursos" className="hover:text-(--theme-text-900)">
          Recursos
        </a>
        <a href="#perguntas" className="hover:text-(--theme-text-900)">
          Perguntas
        </a>
      </nav>
    </footer>
  )
}
