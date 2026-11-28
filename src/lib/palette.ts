/**
 * Paleta de cores dos tipos de atividade: tons 300 (claros) da paleta padrão do Tailwind CSS.
 * Os valores ficam em hexadecimal para serem salvos e exportados.
 */
export const ACTIVITY_TYPE_COLORS = [
  { name: 'Ardósia', tailwind: 'slate-300', hex: '#cbd5e1' },
  { name: 'Pedra', tailwind: 'stone-300', hex: '#d6d3d1' },
  { name: 'Vermelho', tailwind: 'red-300', hex: '#fca5a5' },
  { name: 'Laranja', tailwind: 'orange-300', hex: '#fdba74' },
  { name: 'Âmbar', tailwind: 'amber-300', hex: '#fcd34d' },
  { name: 'Amarelo', tailwind: 'yellow-300', hex: '#fde047' },
  { name: 'Lima', tailwind: 'lime-300', hex: '#bef264' },
  { name: 'Verde', tailwind: 'green-300', hex: '#86efac' },
  { name: 'Esmeralda', tailwind: 'emerald-300', hex: '#6ee7b7' },
  { name: 'Verde-azulado', tailwind: 'teal-300', hex: '#5eead4' },
  { name: 'Ciano', tailwind: 'cyan-300', hex: '#67e8f9' },
  { name: 'Céu', tailwind: 'sky-300', hex: '#7dd3fc' },
  { name: 'Azul', tailwind: 'blue-300', hex: '#93c5fd' },
  { name: 'Índigo', tailwind: 'indigo-300', hex: '#a5b4fc' },
  { name: 'Violeta', tailwind: 'violet-300', hex: '#c4b5fd' },
  { name: 'Roxo', tailwind: 'purple-300', hex: '#d8b4fe' },
  { name: 'Fúcsia', tailwind: 'fuchsia-300', hex: '#f0abfc' },
  { name: 'Rosa', tailwind: 'pink-300', hex: '#f9a8d4' },
] as const

/** Primeira cor de tipo de atividade ainda não usada pelos tipos dados (ou cicla pela paleta). */
export function nextActivityTypeColor(types: readonly { color: string }[]): string {
  const used = new Set(types.map((t) => t.color))
  return (ACTIVITY_TYPE_COLORS.find((c) => !used.has(c.hex)) ?? ACTIVITY_TYPE_COLORS[types.length % ACTIVITY_TYPE_COLORS.length]).hex
}

/**
 * Cores dos cronogramas: famílias de cor do Tailwind CSS. Cada uma vira um tema (ver `index.css`,
 * `[data-theme]`): ícone no tom 700, fundo da página no 50 e bordas no 200 (linhas suaves no 100, fortes no 300).
 */
export const SCHEDULE_COLORS = [
  { key: 'slate', name: 'Ardósia' },
  { key: 'red', name: 'Vermelho' },
  { key: 'orange', name: 'Laranja' },
  { key: 'amber', name: 'Âmbar' },
  { key: 'yellow', name: 'Amarelo' },
  { key: 'lime', name: 'Lima' },
  { key: 'green', name: 'Verde' },
  { key: 'emerald', name: 'Esmeralda' },
  { key: 'teal', name: 'Verde-azulado' },
  { key: 'cyan', name: 'Ciano' },
  { key: 'sky', name: 'Céu' },
  { key: 'blue', name: 'Azul' },
  { key: 'indigo', name: 'Índigo' },
  { key: 'violet', name: 'Violeta' },
  { key: 'purple', name: 'Roxo' },
  { key: 'fuchsia', name: 'Fúcsia' },
  { key: 'pink', name: 'Rosa' },
  { key: 'rose', name: 'Rosa-claro' },
] as const

export type ScheduleColor = (typeof SCHEDULE_COLORS)[number]['key']

export const isScheduleColor = (v: unknown): v is ScheduleColor =>
  typeof v === 'string' && SCHEDULE_COLORS.some((c) => c.key === v)

/** Tom de uma família de cor do Tailwind (variável CSS do tema), ex.: tailwindShade('blue', 700). */
export const tailwindShade = (color: ScheduleColor, shade: 50 | 100 | 200 | 300 | 700) => `var(--color-${color}-${shade})`
