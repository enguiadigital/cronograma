export type DayIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6 // 0 = segunda ... 5 = sábado, 6 = domingo

/** Agenda. */
export type Agenda = { id: string; name: string }

export type Category = { id: string; name: string; color: string }

export type Activity = {
  id: string
  agendaId: string
  categoryId: string
  day: DayIndex
  startMinutes: number // minutos desde 00:00, ex.: 480 = 08:00
  endMinutes: number // ex.: 540 = 09:00
  description?: string
}

/** Um intervalo de tempo num dia, sem dono nem categoria. */
export type TimeRange = { day: DayIndex; startMinutes: number; endMinutes: number }

/** Grade (dias e período), comum a todas as agendas. */
export type GridSettings = {
  /** Dias exibidos, em ordem (0 = segunda … 6 = domingo). */
  days: DayIndex[]
  /** Início do período, em minutos desde 00:00 (múltiplo de 30). */
  startMinutes: number
  /** Fim do período, em minutos desde 00:00 (múltiplo de 30, até 24:00). */
  endMinutes: number
}

export type AppData = {
  agendas: Agenda[]
  categories: Category[]
  activities: Activity[]
  grid: GridSettings
}

/**
 * Cronograma: um conjunto independente de agendas, categorias, atividades e grade.
 * `color` é a família de cor opcional do Tailwind (ex.: "blue"): ícone (700), fundo da página (50) e bordas (100–300).
 */
export type Schedule = { id: string; name: string; color?: string; data: AppData }

/** Tudo o que o app guarda: a lista de cronogramas (vazia se todos forem excluídos). */
export type RootData = { schedules: Schedule[] }
