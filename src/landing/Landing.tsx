import {
  CalendarCheck,
  CalendarDays,
  CalendarPlus,
  CalendarRange,
  ChartPie,
  ChevronDown,
  Clock,
  Copy,
  MapPin,
  MousePointerClick,
  Plus,
  Printer,
  Settings,
  Tags,
  Video,
} from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { Logo } from '../components/Logo'
import { weekOf } from '../lib/agenda'
import { contrastText } from '../lib/color'
import { addDays, formatDateLong, todayISO } from '../lib/dates'
import { cn, initials } from '../lib/misc'
import { DAYS, STEP, formatDuration, formatMinutes, formatRange } from '../lib/time'

/**
 * Landing page: aparece no lugar do app enquanto não há nenhum cronograma. "Criar cronograma" abre a tela de novo
 * cronograma. Usa as mesmas cores, fontes e botões do app
 * (index.css), inclusive o tema escolhido lá.
 */
type Props = {
  /** "Criar cronograma": abre a tela de novo cronograma. */
  onCreate: () => void
}

export function Landing({ onCreate, themeMenu }: Props & { themeMenu: ReactNode }) {
  return (
    // Rola por conta própria (o app ocupa a altura da tela, sem rolagem da página).
    <div className="min-h-0 flex-1 overflow-y-auto bg-(--theme-bg) text-(--theme-text-900)">
      <Nav themeMenu={themeMenu} />
      <main>
        <Hero onCreate={onCreate} />
        <Features />
        <FinalCta onCreate={onCreate} />
      </main>
      <footer className="px-6 py-10 text-center text-sm text-(--theme-text-500)">
        Cronogramas · Seus cronogramas ficam salvos neste navegador.
      </footer>
    </div>
  )
}

/** Botão "Criar cronograma" (no hero e no fim da página). */
function CreateButton({ className, onClick }: { className: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={`btn min-h-12 px-7 text-base ${className}`}>
      Criar cronograma
    </button>
  )
}

function Brand() {
  return (
    <span className="flex items-center gap-2.5 font-semibold">
      <Logo className="size-8" />
      Cronogramas
    </span>
  )
}

/** Header: logo à esquerda e o botão "Tema" (o mesmo menu de temas do app) à direita. */
function Nav({ themeMenu }: { themeMenu: ReactNode }) {
  return (
    <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
      <Brand />
      {themeMenu}
    </header>
  )
}

function Hero({ onCreate }: Props) {
  return (
    <section className="mx-auto max-w-7xl px-6 pt-12 pb-20 text-center sm:pt-20">
      <h1 className="mx-auto max-w-4xl text-4xl font-bold tracking-tight text-balance sm:text-5xl">
        Equipe organizada, horários bem distribuídos{' '}
        <span className="text-(--theme-text-500)">e uma semana que funciona de verdade.</span>
      </h1>
      <p className="mx-auto mt-6 max-w-2xl text-lg text-pretty text-(--theme-text-600)">
        Monte o cronograma semanal da sua equipe e acompanhe todos horários na agenda. Faça agendamentos de atendimentos e reuniões e mantenha todos alinhados durante a semana.
      </p>
      <div className="mt-9 flex flex-col items-center gap-3">
        <CreateButton className="btn-primary" onClick={onCreate} />
        <p className="text-sm text-(--theme-text-500)">Grátis, direto no navegador. Sem cadastro.</p>
      </div>
      <GridPreview />
      <p className="mt-4 text-sm text-(--theme-text-500)">
        Clique numa bolinha para ver o cronograma de cada pessoa, ou no logo para voltar à agenda.
      </p>
    </section>
  )
}

/* ---------- Prévia do app (ilustração interativa, no visual do app) ---------- */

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
  categories: Record<string, PreviewCategory>
  /** Um item por dia (segunda a sexta). */
  days: PreviewSlot[][]
}

/** As categorias padrão do app (data/defaults.ts). */
const DEFAULT_PREVIEW_CATEGORIES: Record<string, PreviewCategory> = {
  atendimento: { name: 'Atendimento', color: '#93c5fd' },
  planejamento: { name: 'Planejamento', color: '#86efac' },
  administrativo: { name: 'Administrativo', color: '#fdba74' },
  reuniao: { name: 'Reunião', color: '#c4b5fd' },
  estudo: { name: 'Estudo', color: '#fde047' },
  intervalo: { name: 'Intervalo/Almoço', color: '#cbd5e1' },
}

const PREVIEW_SCHEDULES: PreviewSchedule[] = [
  {
    name: 'Carla Mendes',
    categories: DEFAULT_PREVIEW_CATEGORIES,
    days: [
      [
        [0, 2, 'reuniao'],
        [2, 7, 'atendimento'],
        [7, 8, 'administrativo'],
        [8, 10, 'intervalo'],
        [10, 14, 'atendimento'],
      ],
      [
        [0, 4, 'planejamento'],
        [4, 5, 'intervalo'],
        [5, 8, 'atendimento'],
        [8, 10, 'intervalo'],
        [10, 13, 'estudo'],
      ],
      [
        [1, 3, 'reuniao'],
        [3, 8, 'atendimento'],
        [8, 10, 'intervalo'],
        [10, 12, 'administrativo'],
        [12, 14, 'atendimento'],
      ],
      [
        [0, 4, 'atendimento'],
        [4, 6, 'estudo'],
        [6, 8, 'atendimento'],
        [8, 10, 'intervalo'],
        [10, 12, 'reuniao'],
      ],
      [
        [0, 2, 'reuniao'],
        [2, 6, 'atendimento'],
        [6, 8, 'planejamento'],
        [8, 10, 'intervalo'],
        [10, 14, 'administrativo'],
      ],
    ],
  },
  {
    name: 'Rafael Lima',
    categories: {
      daily: { name: 'Daily', color: '#7dd3fc' },
      desenvolvimento: { name: 'Desenvolvimento', color: '#a5b4fc' },
      design: { name: 'Design', color: '#f9a8d4' },
      revisao: { name: 'Revisão de código', color: '#5eead4' },
      planejamento: { name: 'Planejamento', color: '#fdba74' },
      almoco: { name: 'Almoço', color: '#cbd5e1' },
    },
    days: [
      [
        [0, 1, 'daily'],
        [1, 4, 'planejamento'],
        [4, 8, 'desenvolvimento'],
        [8, 10, 'almoco'],
        [10, 14, 'desenvolvimento'],
      ],
      [
        [0, 1, 'daily'],
        [1, 6, 'desenvolvimento'],
        [6, 8, 'revisao'],
        [8, 10, 'almoco'],
        [10, 13, 'design'],
      ],
      [
        [0, 1, 'daily'],
        [1, 4, 'design'],
        [4, 8, 'desenvolvimento'],
        [8, 10, 'almoco'],
        [11, 14, 'desenvolvimento'],
      ],
      [
        [0, 1, 'daily'],
        [1, 8, 'desenvolvimento'],
        [8, 10, 'almoco'],
        [10, 12, 'revisao'],
        [12, 14, 'design'],
      ],
      [
        [0, 1, 'daily'],
        [1, 5, 'revisao'],
        [5, 8, 'desenvolvimento'],
        [8, 10, 'almoco'],
        [10, 13, 'planejamento'],
      ],
    ],
  },
  {
    name: 'Júlia Alves',
    categories: {
      aula: { name: 'Aula', color: '#c4b5fd' },
      pratica: { name: 'Prática', color: '#86efac' },
      mentoria: { name: 'Mentoria', color: '#fda4af' },
      leitura: { name: 'Leitura', color: '#93c5fd' },
      almoco: { name: 'Almoço', color: '#cbd5e1' },
    },
    days: [
      [
        [0, 4, 'aula'],
        [4, 8, 'pratica'],
        [8, 10, 'almoco'],
        [10, 12, 'leitura'],
      ],
      [
        [2, 4, 'mentoria'],
        [4, 8, 'pratica'],
        [8, 10, 'almoco'],
        [10, 14, 'pratica'],
      ],
      [
        [0, 4, 'aula'],
        [4, 6, 'leitura'],
        [8, 10, 'almoco'],
        [10, 14, 'pratica'],
      ],
      [
        [0, 6, 'pratica'],
        [6, 8, 'mentoria'],
        [8, 10, 'almoco'],
        [10, 12, 'leitura'],
      ],
      [
        [0, 4, 'aula'],
        [4, 8, 'pratica'],
        [8, 10, 'almoco'],
      ],
    ],
  },
]

/** Linha de 30 min (a partir das 08:00) → minutos do dia. */
const rowMinutes = (row: number) => PREVIEW_START + row * STEP
/** Linhas da grade: o início de cada meia hora. */
const PREVIEW_ROWS = Array.from({ length: (PREVIEW_END - PREVIEW_START) / STEP }, (_, i) => rowMinutes(i))

/** Sombra dos painéis brancos do app (grade e Resumo). */
const panelShadow = 'shadow-[0_1px_3px_0_rgb(15_23_42/0.06),0_1px_2px_-1px_rgb(15_23_42/0.04)]'

/**
 * Prévia do app, com a mesma estrutura e o mesmo visual dele: barra lateral (o logo, que abre a agenda, uma bolinha por
 * cronograma, o "+" e, embaixo, a engrenagem), título do cronograma no meio com o botão do Resumo à direita, a grade
 * (cabeçalho dos dias, horários, atividades e o rodapé com o total de cada dia) e o painel "Resumo". Clicar numa bolinha
 * troca o cronograma; o botão do relógio abre e fecha o Resumo (começa fechado); o logo mostra a agenda da semana (é por ela que a prévia começa).
 */
function GridPreview() {
  const [view, setView] = useState<'grid' | 'agenda'>('agenda')
  const [selected, setSelected] = useState(0)
  const [summaryOpen, setSummaryOpen] = useState(false)
  const reduceMotion = useReducedMotion()
  const schedule = PREVIEW_SCHEDULES[selected]
  const slots = schedule.days.flat()
  const byCategory = Object.entries(schedule.categories)
    .map(([key, category]) => ({
      ...category,
      minutes: slots.reduce((sum, [start, end, cat]) => (cat === key ? sum + (end - start) * STEP : sum), 0),
    }))
    .filter((c) => c.minutes > 0)
    .sort((a, b) => b.minutes - a.minutes)
  const total = byCategory.reduce((sum, c) => sum + c.minutes, 0)

  return (
    <div className="mx-auto mt-16 overflow-hidden rounded-2xl text-left shadow-[0_24px_60px_-20px_rgb(15_23_42/0.25)] ring-1 ring-slate-200">
      {/* "Janela" do navegador */}
      <div className="flex items-center gap-1.5 border-b border-slate-200 bg-white px-5 py-3.5">
        <span className="size-2.5 rounded-full bg-slate-200" />
        <span className="size-2.5 rounded-full bg-slate-200" />
        <span className="size-2.5 rounded-full bg-slate-200" />
      </div>

      {/* O app: fundo da página na cor do tema. */}
      <div className="flex bg-(--theme-bg) transition-colors">
        {/* Barra lateral */}
        <div className="flex w-15 shrink-0 flex-col items-center gap-3 p-3">
          {/* Logo: abre a agenda (como no app). */}
          <button
            type="button"
            title="Agenda"
            aria-label="Ver a agenda"
            aria-pressed={view === 'agenda'}
            onClick={() => setView('agenda')}
            className="shrink-0 cursor-pointer rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-(--theme-icon)"
          >
            <Logo className="size-9" />
          </button>
          {PREVIEW_SCHEDULES.map((s, i) => (
            <button
              key={s.name}
              type="button"
              title={s.name}
              aria-label={`Ver o cronograma ${s.name}`}
              aria-pressed={view === 'grid' && i === selected}
              onClick={() => {
                setSelected(i)
                setView('grid')
              }}
              className={cn(
                'grid size-8 cursor-pointer place-items-center rounded-full bg-white text-[11px] font-semibold text-(--theme-text-700) ring-1 ring-(--theme-border-strong) transition outline-none hover:ring-(--theme-icon)/60 focus-visible:ring-2 focus-visible:ring-(--theme-icon)',
                view === 'grid' &&
                  i === selected &&
                  'text-(--theme-text-900) ring-2 ring-(--theme-icon) ring-offset-2 ring-offset-(--theme-bg) hover:ring-(--theme-icon)',
              )}
            >
              {initials(s.name)}
            </button>
          ))}
          <span
            aria-hidden
            className="grid size-9 shrink-0 place-items-center rounded-full border border-dashed border-(--theme-border-strong) text-(--theme-text-500)"
          >
            <Plus size={16} />
          </span>
          {/* Engrenagem (no app, abre o tema). */}
          <span aria-hidden className="mt-auto grid size-9 place-items-center text-(--theme-text-500)">
            <Settings size={18} />
          </span>
        </div>

        {view === 'agenda' ? (
          <AgendaPreview />
        ) : (
          <div className="flex min-w-0 flex-1 flex-col pr-3 pb-3">
            {/* Header: nome do cronograma no meio e, à direita, o botão do Resumo. */}
            <div className="-mr-3 grid min-h-15 grid-cols-[1fr_auto_1fr] items-center gap-2 p-3">
              <div />
              <h2 className="min-w-0 truncate px-1.5 py-0.5 text-center text-base font-semibold text-(--theme-text-900) sm:text-lg">
                {schedule.name}
              </h2>
              <div className="flex justify-end">
                {/* (o painel só cabe em telas largas, como no app) */}
                <button
                  type="button"
                  title={summaryOpen ? 'Ocultar resumo' : 'Resumo'}
                  aria-label="Resumo"
                  aria-pressed={summaryOpen}
                  onClick={() => setSummaryOpen((open) => !open)}
                  className={cn(
                    'hidden size-9 cursor-pointer place-items-center rounded-full outline-none hover:bg-white hover:text-(--theme-icon) focus-visible:ring-2 focus-visible:ring-(--theme-icon) lg:grid',
                    summaryOpen ? 'bg-white text-(--theme-icon)' : 'text-(--theme-text-500)',
                  )}
                >
                  <Clock size={18} />
                </button>
              </div>
            </div>

            <div className="flex min-w-0 gap-3">
              {/* Grade */}
              <div
                aria-hidden
                className={cn('theme-neutral min-w-0 flex-1 overflow-x-auto rounded-xl bg-(--theme-bg)', panelShadow)}
              >
                <div className="min-w-190">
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
                          const category = schedule.categories[cat]
                          const compact = end - start === 1
                          const time = formatRange(rowMinutes(start), rowMinutes(end))
                          return (
                            <div
                              key={`${selected}-${start}`}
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
                  {/* Rodapé: quantidade de atividades e total de horas de cada dia. */}
                  <div className="flex border-t border-(--theme-border-strong)">
                    <div className="w-14 shrink-0 border-r border-(--theme-border)" />
                    {PREVIEW_DAYS.map((d, day) => {
                      const own = schedule.days[day]
                      const minutes = own.reduce((sum, [start, end]) => sum + (end - start) * STEP, 0)
                      return (
                        <div
                          key={d}
                          className="min-w-0 flex-1 truncate border-r border-(--theme-border) py-2 pr-2 pl-3 text-center text-sm text-(--theme-text-500) tabular-nums last:border-r-0"
                        >
                          {own.length} atividades · {formatDuration(minutes)}
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>

              {/* Painel "Resumo": abre e fecha animando a largura, como no app (só em telas largas). */}
              <AnimatePresence initial={false}>
                {summaryOpen && (
                  <motion.div
                    key="summary"
                    className="hidden shrink-0 overflow-clip [overflow-clip-margin:4px] lg:flex"
                    initial={{ width: 0, marginLeft: -12, opacity: 0 }}
                    animate={{ width: 320, marginLeft: 0, opacity: 1 }}
                    exit={{ width: 0, marginLeft: -12, opacity: 0 }}
                    transition={reduceMotion ? { duration: 0 } : { duration: 0.28, ease: [0.32, 0.72, 0, 1] }}
                  >
                    <aside
                      aria-label="Resumo"
                      className={cn(
                        'theme-neutral flex w-80 shrink-0 flex-col rounded-xl bg-(--theme-bg)',
                        panelShadow,
                      )}
                    >
                      <h3 className="border-b border-(--theme-border-strong) py-2 text-center text-sm font-semibold text-(--theme-text-700)">
                        Resumo
                      </h3>
                      <div className="p-4">
                        <dl className="mb-4 grid grid-cols-2 gap-3 border-b border-(--theme-border) pb-4">
                          <div>
                            <dt className="text-xs text-(--theme-text-500)">Horas</dt>
                            <dd className="text-xl font-semibold text-(--theme-text-900) tabular-nums">
                              {formatDuration(total)}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs text-(--theme-text-500)">Atividades</dt>
                            <dd className="text-xl font-semibold text-(--theme-text-900) tabular-nums">
                              {slots.length}
                            </dd>
                          </div>
                        </dl>
                        <ul className="space-y-3">
                          {byCategory.map((c) => (
                            <li key={c.name}>
                              <div className="flex items-center justify-between gap-2 text-sm">
                                <span className="flex min-w-0 items-center gap-2 text-(--theme-text-700)">
                                  <span
                                    className="size-2.5 shrink-0 rounded-full"
                                    style={{ backgroundColor: c.color }}
                                  />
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
                          ))}
                        </ul>
                      </div>
                    </aside>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

/* ---------- Prévia da agenda ---------- */

/** Categorias que aparecem na prévia da agenda (os horários que se agendam), por cronograma. */
const AGENDA_CATEGORIES = [['atendimento'], ['revisao', 'design'], ['mentoria']]

/** Agendamentos da prévia: `cronograma-dia-linha` → o que foi agendado. */
const PREVIEW_BOOKINGS: Record<
  string,
  { title: string; description?: string; mode: 'presencial' | 'online'; place: string }
> = {
  '0-0-2': { title: 'Atendimento: Marina Souza', mode: 'presencial', place: 'Sala 2' },
  '1-0-10': { title: 'Revisão da tela de login', mode: 'online', place: 'meet.google.com/kfp-qzta-wre' },
  '2-1-2': { title: 'Mentoria com a Ana', description: 'Plano de estudos do mês', mode: 'online', place: 'Online' },
  '0-2-3': { title: 'Retorno: Lopes & Filhos', mode: 'presencial', place: 'Av. Brasil, 1200' },
  '1-3-10': { title: 'Revisão do checkout', mode: 'online', place: 'Online' },
}

/** Altura da prévia da agenda: a mesma da grade (cabeçalho, linhas e rodapé), para a prévia não mudar de tamanho. */
const AGENDA_HEIGHT = 37 + PREVIEW_ROWS.length * ROW + 37

/**
 * Prévia da agenda, no visual do app: o título "Agenda" com o botão de novo agendamento, a barra de filtros (período,
 * situação, cronograma e categoria) e a semana de hoje, dia a dia, com os horários livres ("Livre · categoria") e os
 * agendados (título, descrição e local ou link) dos cronogramas da prévia.
 */
function AgendaPreview() {
  const today = todayISO()
  const monday = weekOf(today).start
  const days = PREVIEW_DAYS.map((_, day) => {
    const date = addDays(monday, day)
    const rows = PREVIEW_SCHEDULES.flatMap((schedule, s) =>
      schedule.days[day]
        .filter(([, , cat]) => AGENDA_CATEGORIES[s].includes(cat))
        .map(([start, end, cat]) => ({
          key: `${s}-${day}-${start}`,
          start,
          end,
          s,
          schedule,
          category: schedule.categories[cat],
          booking: PREVIEW_BOOKINGS[`${s}-${day}-${start}`],
        })),
    ).sort((a, b) => a.start - b.start || a.s - b.s)
    return { date, rows }
  }).filter((d) => d.rows.length > 0)

  return (
    <div className="flex min-w-0 flex-1 flex-col pr-3 pb-3">
      {/* Header: "Agenda" no meio e, à direita, o novo agendamento. */}
      <div className="-mr-3 grid min-h-15 grid-cols-[1fr_auto_1fr] items-center gap-2 p-3">
        <div />
        <h2 className="text-center text-base font-semibold text-(--theme-text-900) sm:text-lg">Agenda</h2>
        <div className="flex justify-end">
          <span aria-hidden className="grid size-9 place-items-center rounded-full text-(--theme-text-500)">
            <CalendarPlus size={18} />
          </span>
        </div>
      </div>
      <div
        aria-hidden
        className={cn('theme-neutral flex min-w-0 flex-col overflow-hidden rounded-xl bg-(--theme-bg)', panelShadow)}
        style={{ height: AGENDA_HEIGHT }}
      >
        {/* Barra de filtros */}
        <div className="flex shrink-0 items-center gap-2 overflow-hidden border-b border-(--theme-border) px-3 py-2.5">
          <PreviewChip icon={<CalendarDays size={14} className="text-(--theme-icon)" />}>Esta semana</PreviewChip>
          <PreviewChip>Todos</PreviewChip>
          <PreviewChip>Cronograma</PreviewChip>
          <PreviewChip>Categoria</PreviewChip>
        </div>
        {/* Dias */}
        <ol className="min-h-0 flex-1 space-y-4 overflow-hidden pt-2 pb-4">
          {days.map((day) => {
            const booked = day.rows.filter((r) => r.booking).length
            return (
              <li key={day.date}>
                <h3 className="flex items-center gap-2 border-b border-(--theme-border-soft) px-4 py-2 text-sm font-semibold text-(--theme-text-800)">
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
                </h3>
                <ul>
                  {day.rows.map((r) => (
                    <li key={r.key} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                      <span className="w-24 shrink-0 text-(--theme-text-700) tabular-nums max-sm:hidden">
                        {formatRange(rowMinutes(r.start), rowMinutes(r.end))}
                      </span>
                      <span className="flex w-32 shrink-0 items-center gap-2 text-(--theme-text-700) sm:w-44">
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
                          <span className="block truncate font-medium text-(--theme-text-900)">{r.booking.title}</span>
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
      </div>
    </div>
  )
}

/** Botão da barra de filtros da prévia (só a aparência). */
function PreviewChip({ icon, children }: { icon?: ReactNode; children: ReactNode }) {
  return (
    <span className="flex h-8 shrink-0 items-center gap-1.5 rounded-full pr-2 pl-3 text-[13px] font-medium whitespace-nowrap text-(--theme-text-700) ring-1 ring-slate-200">
      {icon}
      {children}
      <ChevronDown size={14} className="opacity-70" />
    </span>
  )
}

/* ---------- Recursos ---------- */

const FEATURES: { icon: ReactNode; title: string; text: string }[] = [
  {
    icon: <MousePointerClick size={20} />,
    title: 'Clique e arraste para criar',
    text: 'Marque o horário direto na grade, inclusive em vários dias de uma vez. Mova e estique as atividades arrastando.',
  },
  {
    icon: <CalendarDays size={20} />,
    title: 'Agenda com os horários livres',
    text: 'Veja, dia a dia, os horários de todos os cronogramas numa só lista, de hoje, da semana ou do período que quiser. Filtre por pessoa, categoria, livres ou agendados.',
  },
  {
    icon: <CalendarCheck size={20} />,
    title: 'Agende em segundos',
    text: 'Clique num horário livre e dê um título, uma descrição e o local ou o link da chamada. Mudanças no cronograma não mexem no que já foi agendado.',
  },
  {
    icon: <CalendarPlus size={20} />,
    title: 'Agendamentos fora da grade',
    text: 'Precisa de um horário que não está no cronograma? Crie um agendamento avulso com a data e a hora que quiser.',
  },
  {
    icon: <Tags size={20} />,
    title: 'Categorias com cores',
    text: 'Reuniões, atendimento, almoço: cada tipo de atividade com a sua cor, para entender a semana num olhar.',
  },
  {
    icon: <ChartPie size={20} />,
    title: 'Resumo das horas',
    text: 'Veja quantas horas cada categoria ocupa na semana e o total de cada dia.',
  },
  {
    icon: <CalendarRange size={20} />,
    title: 'Um cronograma por pessoa ou equipe',
    text: 'Crie quantos cronogramas precisar, cada um com os seus dias e horários, e troque entre eles num clique.',
  },
  {
    icon: <Copy size={20} />,
    title: 'Copiar, colar e desfazer',
    text: 'Selecione várias atividades, copie para outro dia e desfaça qualquer mudança com Ctrl+Z.',
  },
  {
    icon: <Printer size={20} />,
    title: 'Imprima ou leve no celular',
    text: 'Imprima a semana para o mural ou use pelo celular, com a agenda e os cronogramas a um toque.',
  },
]

function Features() {
  return (
    <section className="mx-auto max-w-6xl px-6 py-20">
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">Tudo o que a sua semana precisa</h2>
        <p className="mt-4 text-lg text-pretty text-(--theme-text-600)">
          Monte a escala da equipe e agende os horários livres em minutos, sem planilhas e sem complicação.
        </p>
      </div>
      <ul className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((f) => (
          <li
            key={f.title}
            className="theme-neutral rounded-2xl bg-white p-6 shadow-[0_1px_3px_0_rgb(15_23_42/0.06),0_1px_2px_-1px_rgb(15_23_42/0.04)]"
          >
            <span className="grid size-10 place-items-center rounded-xl bg-slate-100 text-(--theme-icon)">
              {f.icon}
            </span>
            <h3 className="mt-4 font-semibold">{f.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-(--theme-text-600)">{f.text}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}

function FinalCta({ onCreate }: Props) {
  return (
    <section className="mx-auto max-w-6xl px-6 py-10">
      <div className="rounded-3xl bg-(--theme-icon) px-6 py-16 text-center text-white">
        <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">Organize a próxima semana hoje</h2>
        <p className="mx-auto mt-4 max-w-lg text-lg text-pretty text-white/75">
          Comece com um cronograma em branco, adicione as atividades da equipe e agende os horários livres na agenda.
        </p>
        <CreateButton className="mt-8 bg-white text-(--theme-icon) hover:bg-white/90" onClick={onCreate} />
      </div>
    </section>
  )
}
