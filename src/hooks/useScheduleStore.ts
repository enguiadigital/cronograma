import { useCallback, useEffect, useReducer } from 'react'
import type { ScheduleRepository } from '../data/scheduleRepository'
import type { RootData } from '../types'

const HISTORY_LIMIT = 100

type State = {
  loaded: boolean
  past: RootData[]
  present: RootData
  future: RootData[]
}

type Action =
  | { type: 'load'; data: RootData }
  | { type: 'apply'; recipe: (data: RootData) => RootData }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'clearHistory' }

const EMPTY: RootData = { schedules: [] }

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
    case 'clearHistory':
      return state.past.length || state.future.length ? { ...state, past: [], future: [] } : state
    case 'redo': {
      const [next, ...rest] = state.future
      if (!next) return state
      return { ...state, past: [...state.past, state.present], present: next, future: rest }
    }
  }
}

/**
 * Estado global (todos os cronogramas) com histórico para desfazer/refazer.
 * Toda alteração passa por `apply(recipe)`, onde `recipe` é uma função pura
 * (veja `lib/schedules.ts` e `lib/operations.ts`). O estado é persistido pelo repositório a cada mudança.
 * `clearHistory` esvazia o histórico (ao trocar de cronograma, para o Ctrl+Z não mexer em outro cronograma).
 */
export function useScheduleStore(repository: ScheduleRepository) {
  const [state, dispatch] = useReducer(reducer, { loaded: false, past: [], present: EMPTY, future: [] })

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

  const apply = useCallback((recipe: (data: RootData) => RootData) => dispatch({ type: 'apply', recipe }), [])
  const undo = useCallback(() => dispatch({ type: 'undo' }), [])
  const redo = useCallback(() => dispatch({ type: 'redo' }), [])
  const clearHistory = useCallback(() => dispatch({ type: 'clearHistory' }), [])

  return {
    data: state.present,
    loaded: state.loaded,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
    apply,
    undo,
    redo,
    clearHistory,
  }
}
