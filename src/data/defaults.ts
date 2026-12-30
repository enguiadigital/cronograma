import { defaultGrid } from '../lib/time'
import type { AppData, Activity, Category } from '../types'

const DEFAULT_CATEGORIES: Category[] = [
  // Tons 300 do Tailwind (ver lib/palette.ts).
  { id: 'atendimento', name: 'Atendimento', color: '#93c5fd' }, // blue-300
  { id: 'planejamento', name: 'Planejamento', color: '#86efac' }, // green-300
  { id: 'administrativo', name: 'Administrativo', color: '#fdba74' }, // orange-300
  { id: 'reuniao', name: 'Reunião', color: '#c4b5fd' }, // violet-300
  { id: 'estudo', name: 'Estudo', color: '#fde047' }, // yellow-300
  { id: 'intervalo', name: 'Intervalo/Almoço', color: '#cbd5e1' }, // slate-300
]

/** Dados de exemplo: categorias padrão e um cronograma preenchido (usados nos testes). */
export function createDefaultData(): AppData {
  const scheduleId = 'exemplo'
  const scenarioId = 'exemplo:v1'
  const activity = (
    id: string,
    categoryId: string,
    day: Activity['day'],
    start: string,
    end: string,
    description?: string,
  ): Activity => {
    const toMin = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3))
    return {
      id,
      scheduleId,
      scenarioId,
      categoryId,
      day,
      startMinutes: toMin(start),
      endMinutes: toMin(end),
      ...(description ? { description } : {}),
    }
  }
  return {
    schedules: [
      {
        id: scheduleId,
        name: 'Profissional de exemplo',
        grid: defaultGrid(),
        scenarios: [{ id: scenarioId, name: 'Cenário 1' }],
        mainScenarioId: scenarioId,
      },
    ],
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    activities: [
      activity('ex1', 'atendimento', 0, '08:00', '09:30', 'Sala 1'),
      activity('ex2', 'atendimento', 0, '10:00', '11:30', 'Sala 2'),
      activity('ex3', 'intervalo', 0, '12:00', '13:00'),
      activity('ex4', 'planejamento', 1, '08:00', '10:00'),
      activity('ex5', 'reuniao', 1, '14:00', '15:00', 'Reunião de equipe'),
      activity('ex6', 'atendimento', 2, '08:00', '09:30', 'Sala 1'),
      activity('ex7', 'estudo', 2, '16:00', '16:30'),
      activity('ex8', 'administrativo', 3, '19:00', '21:00', 'Relatórios do mês'),
      activity('ex9', 'atendimento', 4, '13:30', '15:00', 'Sala 3'),
    ],
    appointments: [],
  }
}

/** Dados iniciais (primeiro acesso): nenhum cronograma e nenhuma categoria. */
export function createEmptyData(): AppData {
  return { schedules: [], categories: [], activities: [], appointments: [] }
}
