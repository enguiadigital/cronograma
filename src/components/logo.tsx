import { useEffect, useRef } from 'react'
import type { CSSProperties } from 'react'

/**
 * Logo do app (os blocos de `public/logo.svg`) nas cores do tema: o bloco principal na cor de destaque
 * (`--theme-accent`, tom 700 do tema, ou slate-900 sem tema), os outros em versões mais claras dela.
 * Animação (hover e clique): em cada coluna, a divisa entre dois blocos vizinhos desce e sobe, como quem arrasta
 * a borda de um horário — o bloco de cima cresce enquanto o de baixo diminui, e vice-versa. As bordas de fora
 * da coluna ficam paradas. Feita com a Web Animations API (`transform` de cada bloco); some com "reduzir movimento".
 * Com `loop` (tela de carregando), a animação do hover roda sem parar desde o começo, e o mouse não muda nada.
 */
const BLOCKS: { tone: 'strong' | 'mid' | 'soft'; d: string }[] = [
  {
    tone: 'strong',
    d: 'M 499.48 823.54 C 488.56 813.31 484.76 796.36 483.41 781.26 Q 482.08 766.38 481.64 753.75 Q 475.74 582.95 480.78 412.00 Q 481.29 394.66 483.49 374.25 Q 485.24 357.92 490.44 344.23 C 499.56 320.23 519.42 307.26 543.46 300.70 Q 561.59 295.76 580.25 294.18 Q 608.73 291.78 635.98 293.67 C 656.22 295.08 679.33 299.10 695.00 311.97 C 715.46 328.77 717.13 357.90 717.81 382.25 Q 718.44 404.73 718.15 430.50 C 717.43 493.89 716.48 562.71 716.61 622.83 Q 716.72 678.19 716.33 735.00 Q 716.25 747.62 715.28 763.25 C 713.64 789.88 707.78 815.99 681.15 828.42 C 664.16 836.35 644.38 837.00 624.52 837.90 Q 582.36 839.83 543.26 838.36 C 527.60 837.78 511.12 834.45 499.48 823.54 Z',
  },
  {
    tone: 'soft',
    d: 'M 259.82 541.42 C 242.54 532.85 235.19 516.41 232.48 497.99 Q 229.89 480.37 230.73 460.00 C 231.70 436.65 235.08 412.33 245.01 391.32 C 257.46 364.97 282.15 349.44 307.77 337.57 C 327.64 328.37 347.15 320.30 367.96 314.23 Q 383.49 309.71 398.48 308.80 C 417.56 307.63 434.14 317.24 441.75 334.78 Q 446.92 346.70 448.85 361.23 C 452.54 389.13 453.00 417.15 452.05 447.74 Q 451.34 470.49 447.13 487.82 Q 442.80 505.64 430.57 517.77 C 417.75 530.49 398.14 535.28 381.05 538.34 Q 352.59 543.44 321.25 546.24 Q 307.24 547.49 295.00 547.65 C 283.02 547.80 269.82 546.38 259.82 541.42 Z',
  },
  {
    tone: 'mid',
    d: 'M 1187.00 370.11 C 1200.09 384.01 1206.58 402.24 1209.81 420.99 C 1213.81 444.14 1215.62 469.27 1216.78 493.00 Q 1219.98 558.09 1220.31 617.00 C 1220.44 641.02 1219.49 667.34 1212.25 690.73 Q 1201.17 726.56 1164.87 735.88 C 1151.55 739.30 1136.54 740.60 1121.40 741.45 C 1098.24 742.75 1075.55 743.47 1052.76 741.76 C 1038.59 740.69 1024.58 737.67 1013.81 728.45 C 1002.10 718.43 997.29 701.74 995.90 686.51 Q 994.62 672.39 994.23 658.25 C 992.35 589.88 992.61 523.50 992.97 452.50 Q 993.09 427.49 994.80 400.26 Q 995.86 383.33 1000.25 369.68 C 1010.75 336.96 1041.11 332.67 1070.76 333.94 Q 1097.21 335.07 1122.74 340.25 C 1145.19 344.80 1170.66 352.76 1187.00 370.11 Z',
  },
  {
    tone: 'soft',
    d: 'M 912.37 348.36 C 928.82 350.43 943.81 359.53 951.50 374.25 Q 957.82 386.32 960.88 402.15 Q 964.86 422.70 966.02 451.74 Q 966.86 472.77 964.49 492.74 C 961.59 517.05 948.45 534.66 923.50 539.02 C 910.73 541.25 897.97 540.53 884.50 539.45 Q 845.84 536.38 807.67 527.67 Q 802.96 526.60 793.60 523.15 Q 780.89 518.48 771.94 511.35 C 749.26 493.28 745.51 459.55 746.44 432.24 Q 747.00 415.89 751.70 401.95 Q 759.27 379.47 780.30 368.58 Q 792.34 362.35 805.45 358.92 Q 848.16 347.76 893.50 347.15 Q 901.77 347.03 912.37 348.36 Z',
  },
  {
    tone: 'mid',
    d: 'M 743.86 594.33 C 745.52 578.12 750.16 561.29 766.02 553.25 C 778.58 546.89 793.11 546.45 807.26 547.13 C 837.21 548.57 868.04 552.14 896.50 555.48 C 912.87 557.40 931.60 560.24 944.77 570.21 C 959.62 581.46 964.04 597.66 965.69 615.76 Q 967.18 632.03 968.10 651.99 Q 969.69 686.37 970.09 719.75 Q 970.23 732.34 969.11 744.31 C 967.14 765.21 959.33 782.69 938.96 790.74 Q 926.88 795.52 912.24 796.79 Q 868.62 800.56 823.75 800.80 Q 811.39 800.86 798.25 799.99 C 786.67 799.21 773.81 796.85 764.30 790.81 C 744.90 778.49 743.31 753.08 742.74 732.25 Q 741.32 680.23 742.41 619.25 Q 742.64 606.26 743.86 594.33 Z',
  },
  {
    tone: 'mid',
    d: 'M 433.51 935.69 C 417.92 947.73 394.46 947.78 374.25 947.02 Q 342.68 945.82 310.14 940.38 C 291.60 937.28 271.19 931.63 257.55 918.71 C 238.54 900.72 236.71 870.69 235.73 846.25 Q 232.54 766.34 230.96 671.50 Q 230.65 652.88 231.70 635.50 C 233.17 611.26 235.39 584.98 260.29 573.32 Q 271.98 567.85 285.48 565.94 Q 328.74 559.81 376.25 556.72 C 401.42 555.08 433.31 554.12 445.14 581.91 Q 449.65 592.49 450.82 605.26 Q 452.11 619.28 452.49 634.75 Q 455.31 749.42 456.29 857.50 Q 456.49 879.47 453.49 898.48 C 451.20 913.06 445.28 926.61 433.51 935.69 Z',
  },
  {
    tone: 'soft',
    d: 'M 1215.27 860.01 C 1211.06 882.30 1195.41 898.14 1172.50 900.04 Q 1161.38 900.97 1149.48 900.15 C 1122.16 898.27 1093.83 894.46 1068.21 890.59 Q 1053.29 888.34 1041.43 885.59 C 1016.95 879.91 1000.41 866.58 996.53 840.22 C 994.17 824.18 994.53 807.01 998.80 791.68 C 1007.71 759.69 1037.58 758.51 1065.00 758.20 Q 1105.64 757.73 1139.75 758.10 C 1160.09 758.33 1182.86 759.09 1198.13 773.66 Q 1209.09 784.11 1213.24 798.55 Q 1221.47 827.20 1215.27 860.01 Z',
  },
  {
    tone: 'soft',
    d: 'M 925.06 830.18 C 939.13 834.37 952.02 842.18 959.28 854.96 C 966.56 867.78 968.97 882.98 969.88 897.72 Q 972.26 936.56 971.89 982.22 Q 971.68 1007.53 968.67 1032.93 Q 967.03 1046.83 961.89 1059.10 C 950.40 1086.51 922.69 1097.19 895.48 1103.25 Q 874.27 1107.97 846.03 1110.35 Q 823.33 1112.27 801.26 1110.32 Q 793.69 1109.65 785.52 1107.24 C 761.40 1100.12 748.68 1082.35 744.48 1058.50 Q 741.11 1039.32 739.99 1017.25 Q 736.91 956.17 739.25 890.01 Q 739.99 869.25 744.57 851.09 C 753.44 816.00 785.92 814.14 815.99 816.33 Q 863.46 819.80 909.03 826.36 Q 915.25 827.26 925.06 830.18 Z',
  },
  {
    tone: 'mid',
    d: 'M 482.21 919.75 C 484.19 897.01 490.18 873.22 512.32 862.56 C 526.61 855.68 543.23 855.22 559.69 854.63 Q 593.64 853.42 632.25 852.83 Q 645.91 852.61 659.49 853.17 C 681.15 854.06 700.21 862.01 707.53 884.00 Q 711.26 895.19 712.01 907.51 Q 713.26 927.86 713.80 955.00 C 714.44 987.10 715.10 1015.87 713.80 1046.75 C 713.10 1063.20 711.46 1079.54 703.87 1094.02 C 689.72 1121.00 656.82 1124.44 629.77 1126.79 Q 593.08 1129.97 557.00 1126.27 C 539.85 1124.51 516.95 1120.63 503.31 1108.74 Q 490.61 1097.69 486.65 1082.29 Q 482.49 1066.14 481.77 1043.73 Q 480.23 995.04 480.87 943.99 Q 480.99 933.75 482.21 919.75 Z',
  },
  {
    tone: 'mid',
    d: 'M 1029.78 1112.49 C 1006.06 1101.35 999.13 1074.25 997.17 1050.49 Q 994.76 1021.16 995.49 990.09 C 995.85 975.04 996.30 962.52 997.82 948.83 Q 999.33 935.36 1004.70 924.90 C 1016.71 901.51 1046.16 903.58 1068.51 905.94 Q 1108.80 910.21 1149.56 918.18 C 1165.94 921.38 1183.09 927.36 1195.07 939.49 Q 1208.11 952.69 1212.22 971.53 Q 1218.74 1001.44 1209.51 1031.89 Q 1197.86 1070.36 1162.23 1090.34 Q 1150.33 1097.02 1137.67 1101.94 C 1120.11 1108.77 1101.66 1114.12 1083.04 1117.07 C 1064.99 1119.92 1046.07 1120.14 1029.78 1112.49 Z',
  },
  {
    tone: 'soft',
    d: 'M 282.99 1083.28 C 247.44 1072.57 235.51 1044.37 236.08 1009.49 C 236.43 988.53 242.48 969.02 263.53 961.54 Q 273.87 957.86 287.01 957.66 Q 300.98 957.45 315.00 958.55 Q 347.58 961.13 379.50 963.75 Q 391.49 964.74 404.10 966.62 C 415.39 968.31 427.61 972.24 436.34 979.40 C 452.91 992.99 454.97 1016.94 453.62 1036.72 C 452.06 1059.58 442.43 1077.87 419.62 1085.58 Q 405.81 1090.25 389.55 1091.62 Q 352.83 1094.71 317.22 1090.33 Q 298.89 1088.08 282.99 1083.28 Z',
  },
]

const TONES: Record<(typeof BLOCKS)[number]['tone'], string> = {
  strong: 'var(--theme-accent)',
  mid: 'color-mix(in oklab, var(--theme-accent) 72%, white)',
  soft: 'color-mix(in oklab, var(--theme-accent) 48%, white)',
}

/** Colunas do logo: índices de `BLOCKS`, de cima para baixo. */
const COLUMNS = [
  [1, 5, 10],
  [0, 8],
  [3, 4, 7],
  [2, 6, 9],
]
const COLUMN_DELAY = 90

/** Topo e altura de cada bloco (em unidades do viewBox), tirados do próprio caminho. */
const BOUNDS = BLOCKS.map(({ d }) => {
  const ys = (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number).filter((_, i) => i % 2 === 1)
  const top = Math.min(...ys)
  return { top, height: Math.max(...ys) - top }
})

/**
 * Deslocamento de cada divisa ao longo da animação, como fração do quanto ela pode andar (positivo = desce).
 * Em colunas de três blocos as duas divisas andam em sentidos opostos, então o bloco do meio também muda.
 */
const HOVER_PATH = [0, 1, -0.7, 0]
const PRESS_PATH = [0, 1, -0.35, 0]

/** Keyframes de cada bloco: a divisa acima dele move o topo, a de baixo move a base. */
function blockFrames(path: number[]) {
  const frames = new Map<number, Keyframe[]>()
  COLUMNS.forEach((col) => {
    // Cada divisa anda até 40% do menor dos dois blocos que ela separa.
    const reach = col.slice(1).map((b, j) => 0.4 * Math.min(BOUNDS[col[j]].height, BOUNDS[b].height))
    col.forEach((b, j) => {
      const { height } = BOUNDS[b]
      frames.set(
        b,
        path.map((f, k) => {
          const shift = (edge: number) => (edge < 0 || edge >= reach.length ? 0 : (edge % 2 ? -f : f) * reach[edge])
          const dTop = shift(j - 1)
          const dBottom = shift(j)
          return {
            transform: `translateY(${dTop}px) scaleY(${(height + dBottom - dTop) / height})`,
            easing: k === 0 ? 'cubic-bezier(0.4, 0, 0.2, 1)' : 'ease-in-out',
          }
        }),
      )
    })
  })
  return frames
}

const HOVER_FRAMES = blockFrames(HOVER_PATH)
const PRESS_FRAMES = blockFrames(PRESS_PATH)
const columnOf = (b: number) => COLUMNS.findIndex((col) => col.includes(b))

export function Logo({
  className,
  style,
  loop = false,
}: {
  className?: string
  style?: CSSProperties
  loop?: boolean
}) {
  const paths = useRef<(SVGPathElement | null)[]>([])
  const running = useRef<Animation[]>([])
  const hovered = useRef(false)

  useEffect(() => () => running.current.forEach((a) => a.cancel()), [])

  const play = (frames: Map<number, Keyframe[]>, options: KeyframeAnimationOptions, onDone?: () => void) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    running.current.forEach((a) => a.cancel())
    running.current = paths.current.flatMap((el, b) =>
      el ? [el.animate(frames.get(b)!, { ...options, delay: columnOf(b) * COLUMN_DELAY, fill: 'backwards' })] : [],
    )
    if (onDone) Promise.all(running.current.map((a) => a.finished)).then(onDone, () => {})
  }

  const startHover = () => play(HOVER_FRAMES, { duration: 1400, iterations: Infinity })

  // Ao sair, cada bloco termina a volta em que está (sem pular para a posição inicial).
  const stopHover = () => {
    hovered.current = false
    running.current.forEach((a) => {
      const iteration = a.effect?.getComputedTiming().currentIteration
      if (a.effect?.getTiming().iterations === Infinity) a.effect.updateTiming({ iterations: (iteration ?? 0) + 1 })
    })
  }

  // Em loop: começa ao aparecer e só para ao sair da tela.
  useEffect(() => {
    if (loop) startHover()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loop])

  return (
    <svg
      aria-hidden
      viewBox="225 210 1000 1000"
      className={['logo', className].filter(Boolean).join(' ')}
      style={style}
      onPointerEnter={
        loop
          ? undefined
          : () => {
              hovered.current = true
              startHover()
            }
      }
      onPointerLeave={loop ? undefined : stopHover}
      onPointerDown={
        loop ? undefined : () => play(PRESS_FRAMES, { duration: 650 }, () => hovered.current && startHover())
      }
    >
      {BLOCKS.map((p, i) => (
        <path
          key={i}
          ref={(el) => {
            paths.current[i] = el
          }}
          d={p.d}
          style={{ fill: TONES[p.tone] }}
        />
      ))}
    </svg>
  )
}
