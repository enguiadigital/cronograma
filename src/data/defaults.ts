import { DEFAULT_SETTINGS } from '../lib/time'
import type { AppData, Activity, ActivityType } from '../types'

export const DEFAULT_ACTIVITY_TYPES: ActivityType[] = [
  // Tons 300 do Tailwind (ver lib/palette.ts).
  { id: 'aula', name: 'Aula', color: '#93c5fd' }, // blue-300
  { id: 'preparacao', name: 'Preparação de aula', color: '#86efac' }, // green-300
  { id: 'correcao', name: 'Correção de provas/trabalhos', color: '#fdba74' }, // orange-300
  { id: 'reuniao', name: 'Reunião', color: '#c4b5fd' }, // violet-300
  { id: 'atendimento', name: 'Atendimento a alunos', color: '#fde047' }, // yellow-300
  { id: 'intervalo', name: 'Intervalo/Almoço', color: '#cbd5e1' }, // slate-300
]

/** Dados de exemplo: tipos de atividade padrão e uma agenda preenchida (usados nos testes). */
export function createDefaultData(): AppData {
  const agendaId = 'exemplo'
  const s = (
    id: string,
    typeId: string,
    day: Activity['day'],
    start: string,
    end: string,
    description?: string,
  ): Activity => {
    const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3))
    return {
      id,
      agendaId,
      typeId,
      day,
      startMinutes: toMin(start),
      endMinutes: toMin(end),
      ...(description ? { description } : {}),
    }
  }
  return {
    agendas: [{ id: agendaId, name: 'Agenda de exemplo' }],
    activityTypes: DEFAULT_ACTIVITY_TYPES.map((t) => ({ ...t })),
    settings: { ...DEFAULT_SETTINGS, days: [...DEFAULT_SETTINGS.days] },
    activities: [
      s('ex1', 'aula', 0, '08:00', '09:30', 'Turma 3ºA'),
      s('ex2', 'aula', 0, '10:00', '11:30', 'Turma 2ºB'),
      s('ex3', 'intervalo', 0, '12:00', '13:00'),
      s('ex4', 'preparacao', 1, '08:00', '10:00'),
      s('ex5', 'reuniao', 1, '14:00', '15:00', 'Conselho de classe'),
      s('ex6', 'aula', 2, '08:00', '09:30', 'Turma 3ºA'),
      s('ex7', 'atendimento', 2, '16:00', '16:30'),
      s('ex8', 'correcao', 3, '19:00', '21:00', 'Provas bimestrais'),
      s('ex9', 'aula', 4, '13:30', '15:00', 'Turma 1ºC'),
    ],
  }
}

/** Dados de um cronograma novo: configuração padrão, nenhuma agenda e nenhuma categoria. */
export function createEmptyData(): AppData {
  return {
    agendas: [],
    activityTypes: [],
    settings: { ...DEFAULT_SETTINGS, days: [...DEFAULT_SETTINGS.days] },
    activities: [],
  }
}
