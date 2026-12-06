import {
  ArrowRight,
  CalendarRange,
  ChartPie,
  Copy,
  MousePointerClick,
  Printer,
  Tags,
} from 'lucide-react'
import type { ReactNode } from 'react'


/**
 * Landing page: aparece no lugar do app enquanto não há nenhum cronograma. "Criar cronograma" abre a tela de novo
 * cronograma. Usa as mesmas cores, fontes e botões do app
 * (index.css), inclusive o tema escolhido lá.
 */
type Props = {
  /** "Criar cronograma": abre a tela de novo cronograma. */
  onCreate: () => void
}

export function Landing({ onCreate }: Props) {
  return (
    // Rola por conta própria (o app ocupa a altura da tela, sem rolagem da página).
    <div className="min-h-0 flex-1 overflow-y-auto bg-(--theme-bg) text-(--theme-text-900)">
      <Nav />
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
      Criar cronograma <ArrowRight size={18} />
    </button>
  )
}

function Logo() {
  return (
    <span className="flex items-center gap-2.5 font-semibold">
      <span
        aria-hidden
        className="grid size-8 place-items-center rounded-lg bg-(--theme-icon) text-[11px] font-bold text-white"
      >
        CR
      </span>
      Cronogramas
    </span>
  )
}

function Nav() {
  return (
    <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
      <Logo />
    </header>
  )
}

function Hero({ onCreate }: Props) {
  return (
    <section className="mx-auto max-w-6xl px-6 pt-12 pb-20 text-center sm:pt-20">
      <h1 className="mx-auto max-w-4xl text-4xl font-bold tracking-tight text-balance sm:text-5xl">
        Equipe organizada, horários bem distribuídos{' '}
        <span className="text-(--theme-text-500)">e uma semana que funciona de verdade.</span>
      </h1>
      <p className="mx-auto mt-6 max-w-2xl text-lg text-pretty text-(--theme-text-600)">
        Monte o cronograma semanal da sua equipe, distribua atividades em blocos de 30 minutos e visualize os horários de
        cada pessoa em um só lugar. Tenha mais clareza sobre a rotina e mantenha todos alinhados durante a semana.
      </p>
      <div className="mt-9 flex flex-col items-center gap-3">
        <CreateButton className="btn-primary" onClick={onCreate} />
        <p className="text-sm text-(--theme-text-500)">Grátis, direto no navegador. Sem cadastro.</p>
      </div>
      <GridPreview />
    </section>
  )
}

/* ---------- Prévia da grade (ilustração, no visual do app) ---------- */

const PREVIEW_DAYS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta']
const PREVIEW_HOURS = ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00']
/** Altura de uma linha de 30 min na prévia, em px. */
const ROW = 30

type PreviewBlock = { day: number; start: number; end: number; name: string; color: string; time: string }

/** `start`/`end` em linhas de 30 min a partir das 08:00. */
const PREVIEW_BLOCKS: PreviewBlock[] = [
  { day: 0, start: 0, end: 2, name: 'Reunião', color: '#93c5fd', time: '08:00–09:00' },
  { day: 0, start: 2, end: 7, name: 'Atendimento', color: '#86efac', time: '09:00–11:30' },
  { day: 0, start: 8, end: 10, name: 'Almoço', color: '#fcd34d', time: '12:00–13:00' },
  { day: 1, start: 0, end: 5, name: 'Projeto', color: '#c4b5fd', time: '08:00–10:30' },
  { day: 1, start: 5, end: 6, name: 'Pausa', color: '#cbd5e1', time: '10:30–11:00' },
  { day: 1, start: 6, end: 8, name: 'Estudo', color: '#fda4af', time: '11:00–12:00' },
  { day: 1, start: 8, end: 10, name: 'Almoço', color: '#fcd34d', time: '12:00–13:00' },
  { day: 2, start: 1, end: 3, name: 'Reunião', color: '#93c5fd', time: '08:30–09:30' },
  { day: 2, start: 3, end: 8, name: 'Atendimento', color: '#86efac', time: '09:30–12:00' },
  { day: 2, start: 8, end: 10, name: 'Almoço', color: '#fcd34d', time: '12:00–13:00' },
  { day: 3, start: 0, end: 4, name: 'Projeto', color: '#c4b5fd', time: '08:00–10:00' },
  { day: 3, start: 4, end: 8, name: 'Atendimento', color: '#86efac', time: '10:00–12:00' },
  { day: 3, start: 8, end: 10, name: 'Almoço', color: '#fcd34d', time: '12:00–13:00' },
  { day: 4, start: 0, end: 2, name: 'Reunião', color: '#93c5fd', time: '08:00–09:00' },
  { day: 4, start: 2, end: 6, name: 'Estudo', color: '#fda4af', time: '09:00–11:00' },
  { day: 4, start: 6, end: 8, name: 'Pausa', color: '#cbd5e1', time: '11:00–12:00' },
  { day: 4, start: 8, end: 10, name: 'Almoço', color: '#fcd34d', time: '12:00–13:00' },
]

function GridPreview() {
  const rows = (PREVIEW_HOURS.length - 1) * 2
  return (
    <div
      aria-hidden
      className="theme-neutral mx-auto mt-16 max-w-5xl overflow-hidden rounded-2xl bg-white text-left shadow-[0_24px_60px_-20px_rgb(15_23_42/0.25)] ring-1 ring-slate-200"
    >
      {/* "Janela" do app */}
      <div className="flex items-center gap-1.5 border-b border-slate-100 px-4 py-3">
        <span className="size-2.5 rounded-full bg-slate-200" />
        <span className="size-2.5 rounded-full bg-slate-200" />
        <span className="size-2.5 rounded-full bg-slate-200" />
        <span className="ml-3 text-xs font-medium text-(--theme-text-500)">Equipe de atendimento</span>
      </div>
      <div className="overflow-x-auto">
        <div className="min-w-160">
          <div className="flex border-b border-slate-300">
            <div className="w-14 shrink-0 border-r border-slate-200" />
            {PREVIEW_DAYS.map((d) => (
              <div
                key={d}
                className="flex-1 border-r border-slate-200 py-2 text-center text-sm font-semibold text-(--theme-text-700) last:border-r-0"
              >
                {d}
              </div>
            ))}
          </div>
          <div className="flex">
            <div className="relative w-14 shrink-0 border-r border-slate-200" style={{ height: rows * ROW }}>
              {PREVIEW_HOURS.slice(0, -1).map((h, i) => (
                <span
                  key={h}
                  className="absolute right-2 text-[11px] font-medium text-(--theme-text-500)"
                  style={{ top: i * 2 * ROW + 4 }}
                >
                  {h}
                </span>
              ))}
            </div>
            {PREVIEW_DAYS.map((d, day) => (
              <div key={d} className="relative flex-1 border-r border-slate-200 last:border-r-0">
                {Array.from({ length: rows }, (_, r) => (
                  <div
                    key={r}
                    className={
                      r % 2 === 0
                        ? 'border-b border-dashed border-slate-100'
                        : 'border-b border-slate-200 last:border-b-0'
                    }
                    style={{ height: ROW }}
                  />
                ))}
                {PREVIEW_BLOCKS.filter((b) => b.day === day).map((b) => (
                  <div
                    key={`${b.start}-${b.name}`}
                    className="absolute inset-x-px overflow-hidden rounded-md px-1.5 py-1 text-xs leading-tight text-slate-900 shadow-sm"
                    style={{
                      top: b.start * ROW + 1,
                      height: (b.end - b.start) * ROW - 3,
                      backgroundColor: b.color,
                    }}
                  >
                    <span className="block truncate font-semibold">{b.name}</span>
                    {b.end - b.start > 1 && <span className="block truncate opacity-75">{b.time}</span>}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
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
    text: 'Imprima a semana numa folha para o mural ou consulte e edite pelo celular.',
  },
]

function Features() {
  return (
    <section className="mx-auto max-w-6xl px-6 py-20">
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
          Tudo o que a sua semana precisa
        </h2>
        <p className="mt-4 text-lg text-pretty text-(--theme-text-600)">
          Monte a escala da equipe em minutos, sem planilhas e sem complicação.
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
          Comece com um cronograma em branco e adicione as atividades da equipe em poucos minutos.
        </p>
        <CreateButton className="mt-8 bg-white text-(--theme-icon) hover:bg-white/90" onClick={onCreate} />
      </div>
    </section>
  )
}
