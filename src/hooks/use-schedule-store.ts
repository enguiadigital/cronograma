import { useCallback, useEffect, useReducer } from 'react'
import type { ScheduleRepository } from '../data/schedule-repository'
import { createEmptyData } from '../data/defaults'
import type { AppData } from '../types'

const HISTORY_LIMIT = 100

type State = {
  loaded: boolean
  past: AppData[]
  present: AppData
  future: AppData[]
}

type Action =
  | { type: 'load'; data: AppData }
  | { type: 'apply'; recipe: (data: AppData) => AppData }
  | { type: 'undo' }
  | { type: 'redo' }

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'load':
      return { loaded: true, past: [], present: action.data, future: [] }
    case 'apply': {
      const next = action.recipe(state.present)
      if (next === state.present) return state
      return { ...state, past: [...state.past, state.present].slice(-HISTORY_LIMIT), present: next, future: [] }
    }
    case 'undo': {
      const previous = state.past.at(-1)
      if (!previous) return state
      return { ...state, past: state.past.slice(0, -1), present: previous, future: [state.present, ...state.future] }
    }
    case 'redo': {
      const [next, ...rest] = state.future
      if (!next) return state
      return { ...state, past: [...state.past, state.present], present: next, future: rest }
    }
  }
}

/**
 * Estado global (cronogramas, categorias e atividades) com histórico para desfazer/refazer.
 * Toda alteração passa por `apply(recipe)`, onde `recipe` é uma função pura (veja `lib/operations.ts`).
 * O estado é persistido pelo repositório a cada mudança.
 */
export function useScheduleStore(repository: ScheduleRepository) {
  const [state, dispatch] = useReducer(reducer, undefined, () => ({ loaded: false, past: [], present: createEmptyData(), future: [] }))

  useEffect(() => {
    let cancelled = false
    repository.load().then((data) => {
      if (!cancelled) dispatch({ type: 'load', data })
    })
    return () => {
      cancelled = true
    }
  }, [repository])

  useEffect(() => {
    if (!state.loaded) return
    repository.save(state.present).catch((error) => console.error('Falha ao salvar os dados.', error))
  }, [repository, state.loaded, state.present])

  const apply = useCallback((recipe: (data: AppData) => AppData) => dispatch({ type: 'apply', recipe }), [])
  const undo = useCallback(() => dispatch({ type: 'undo' }), [])
  const redo = useCallback(() => dispatch({ type: 'redo' }), [])

  return {
    data: state.present,
    loaded: state.loaded,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
    apply,
    undo,
    redo,
  }
}
