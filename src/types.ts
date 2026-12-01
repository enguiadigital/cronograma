export type DayIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6 // 0 = segunda ... 5 = sábado, 6 = domingo

/**
 * Cronograma, com a própria grade (dias e período em que as atividades dele podem ficar) e o próprio tema:
 * `color` é a família de cor opcional do Tailwind (ex.: "blue"), aplicada à página enquanto o cronograma está aberto.
 */
export type Schedule = { id: string; name: string; grid: GridSettings; color?: string }

export type Category = { id: string; name: string; color: string }

export type Activity = {
  id: string
  scheduleId: string
  categoryId: string
  day: DayIndex
  startMinutes: number // minutos desde 00:00, ex.: 480 = 08:00
  endMinutes: number // ex.: 540 = 09:00
  description?: string
}

/** Um intervalo de tempo num dia, sem dono nem categoria. */
export type TimeRange = { day: DayIndex; startMinutes: number; endMinutes: number }

/** Grade de um cronograma: dias exibidos e período. */
export type GridSettings = {
  /** Dias exibidos, em ordem (0 = segunda … 6 = domingo). */
  days: DayIndex[]
  /** Início do período, em minutos desde 00:00 (múltiplo de 30). */
  startMinutes: number
  /** Fim do período, em minutos desde 00:00 (múltiplo de 30, até 24:00). */
  endMinutes: number
}

/** Tudo o que o app guarda: os cronogramas (cada um com sua grade e seu tema), as categorias e as atividades. */
export type AppData = {
  schedules: Schedule[]
  categories: Category[]
  activities: Activity[]
}
