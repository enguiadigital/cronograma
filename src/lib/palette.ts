/**
 * Paleta de cores das categorias: tons 300 (claros) da paleta padrão do Tailwind CSS.
 * Os valores ficam em hexadecimal para serem salvos.
 */
export const CATEGORY_COLORS = [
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

/** Primeira cor de categoria ainda não usada pelas categorias dadas (ou cicla pela paleta). */
export function nextCategoryColor(categories: readonly { color: string }[]): string {
  const used = new Set(categories.map((c) => c.color))
  return (CATEGORY_COLORS.find((c) => !used.has(c.hex)) ?? CATEGORY_COLORS[categories.length % CATEGORY_COLORS.length]).hex
}

/**
 * Temas dos cronogramas: famílias de cor do Tailwind CSS. Cada uma vira um tema (ver `index.css`, `[data-theme]`):
 * ícone no tom 700, fundo da página no 50 e bordas no 200 (linhas suaves no 100, fortes no 300).
 */
export const THEME_COLORS = [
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

type ThemeColor = (typeof THEME_COLORS)[number]['key']

export const isThemeColor = (v: unknown): v is ThemeColor => typeof v === 'string' && THEME_COLORS.some((c) => c.key === v)

/** Tom de uma família de cor do Tailwind, ex.: tailwindShade('blue', 700). */
export const tailwindShade = (color: ThemeColor, shade: 50 | 100 | 200 | 300 | 700) => `var(--color-${color}-${shade})`

/** Bolinha de um cronograma (barra lateral e lista do celular): fundo no tom 50 e iniciais no 700 do tema dele. */
export const scheduleDotStyle = (color: string | undefined) =>
  isThemeColor(color) ? { backgroundColor: tailwindShade(color, 50), color: tailwindShade(color, 700) } : undefined
