/** Normaliza "#abc" ou "#aabbcc" para "#aabbcc" (minúsculo). Retorna null se inválido. */
export function normalizeHex(input: string): string | null {
  const value = input.trim().toLowerCase()
  if (/^#[0-9a-f]{6}$/.test(value)) return value
  if (/^#[0-9a-f]{3}$/.test(value)) {
    return '#' + value.slice(1).split('').map((c) => c + c).join('')
  }
  return null
}

function hexToRgb(hex: string): [number, number, number] {
  const n = normalizeHex(hex) ?? '#000000'
  return [1, 3, 5].map((i) => parseInt(n.slice(i, i + 2), 16)) as [number, number, number]
}

/** Luminância relativa (WCAG 2.x). */
export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Escolhe preto ou branco, o que tiver maior contraste com o fundo. */
export function contrastText(background: string): '#000000' | '#ffffff' {
  const l = relativeLuminance(background)
  const contrastWithWhite = 1.05 / (l + 0.05)
  const contrastWithBlack = (l + 0.05) / 0.05
  return contrastWithBlack >= contrastWithWhite ? '#000000' : '#ffffff'
}

export function withAlpha(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}
