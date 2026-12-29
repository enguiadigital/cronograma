export type DayIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6 // 0 = segunda ... 5 = sábado, 6 = domingo

/**
 * Cronograma, com a própria grade (dias e período em que as atividades dele podem ficar) e os cenários dele: cada cenário
 * é um conjunto de atividades na mesma grade. O principal (`mainScenarioId`) é o que vale na agenda.
 */
export type Schedule = {
  id: string
  name: string
  grid: GridSettings
  /** Cenários, em ordem de criação (pelo menos um). */
  scenarios: Scenario[]
  /** Cenário usado na agenda. */
  mainScenarioId: string
  /**
   * Compartilhado por link: id da cópia pública só de leitura (`shares/{shareId}` no Firestore, aberta em `/s/{shareId}`).
   * Sem o campo, não está compartilhado.
   */
  shareId?: string
}

/** Cenário de um cronograma (as atividades dele apontam para ele por `scenarioId`). */
export type Scenario = { id: string; name: string }

export type Category = {
  id: string
  name: string
  color: string
  /**
   * Aceita agendamentos: as atividades dela aparecem como horários livres na agenda. Sem o campo, aceita; enquanto
   * nenhuma categoria tem o campo, a agenda pergunta quais aceitam.
   */
  bookable?: boolean
}

export type Activity = {
  id: string
  scheduleId: string
  /** Cenário do cronograma a que a atividade pertence. */
  scenarioId: string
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

/**
 * Agendamento num horário da agenda (uma atividade de um cronograma numa data). Guarda uma cópia do horário de quando
 * foi feito — data, início, fim, cronograma e categoria (com nome e cor) —: mudar ou excluir a atividade, a categoria ou
 * o cronograma depois não muda nem apaga o agendamento.
 */
export type Appointment = {
  id: string
  /** Data do horário (AAAA-MM-DD). */
  date: string
  startMinutes: number
  endMinutes: number
  /**
   * Cronograma (opcional no agendamento avulso, feito fora dos horários do cronograma) e o nome dele ao agendar (usado
   * se o cronograma for excluído).
   */
  scheduleId?: string
  scheduleName?: string
  /** Categoria (opcional no avulso), com o nome e a cor ao agendar (usados se a categoria for excluída). */
  categoryId?: string
  categoryName?: string
  categoryColor?: string
  /**
   * Atividade de onde veio o horário (só referência). Sem ela, é um agendamento avulso: data, horário, cronograma e
   * categoria escolhidos no formulário (e editáveis).
   */
  activityId?: string
  title: string
  description?: string
  /** Presencial ou online (sem ele, não definido). */
  mode?: 'presencial' | 'online'
  /** Presencial: o local (ex.: "Sala 2"). Online: o link (ex.: da videochamada). */
  location?: string
}

/**
 * Tudo o que o app guarda: os cronogramas (cada um com sua grade e seu tema), as categorias, as atividades e as
 * agendamentos da agenda.
 */
export type AppData = {
  schedules: Schedule[]
  categories: Category[]
  activities: Activity[]
  appointments: Appointment[]
}
