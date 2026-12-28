import { useCallback, useEffect, useReducer, useState } from 'react'
import type { ScheduleRepository } from '../data/schedule-repository'
import { createEmptyData } from '../data/defaults'
import type { AppData } from '../types'

const HISTORY_LIMIT = 100

type State = {
  /** Repositório de onde vieram os dados (`null` = ainda carregando). Só ele recebe as gravações. */
  source: ScheduleRepository | null
  /** Falha ao carregar (do repositório atual). */
  error: unknown
  past: AppData[]
  present: AppData
  future: AppData[]
}

type Action =
  | { type: 'load'; data: AppData; source: ScheduleRepository }
  | { type: 'fail'; error: unknown }
  | { type: 'reset' }
  | { type: 'apply'; recipe: (data: AppData) => AppData }
  | { type: 'undo' }
  | { type: 'redo' }

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'load':
      return { source: action.source, error: null, past: [], present: action.data, future: [] }
    case 'fail':
      return { ...state, source: null, error: action.error }
    case 'reset':
      return { source: null, error: null, past: [], present: createEmptyData(), future: [] }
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
 *
 * O repositório pode mudar (entrar ou sair da conta): os dados do anterior saem, os do novo são carregados (com o
 * histórico de desfazer zerado), e nada de um é gravado no outro. `null`: ainda não se sabe qual usar (aguarda).
 * `retry` tenta carregar de novo depois de uma falha.
 */
export function useScheduleStore(repository: ScheduleRepository | null) {
  const [state, dispatch] = useReducer(reducer, undefined, () => ({
    source: null,
    error: null,
    past: [],
    present: createEmptyData(),
    future: [],
  }))
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    dispatch({ type: 'reset' })
    if (!repository) return
    let cancelled = false
    repository.load().then(
      (data) => !cancelled && dispatch({ type: 'load', data, source: repository }),
      (error) => {
        console.error('Falha ao carregar os dados.', error)
        if (!cancelled) dispatch({ type: 'fail', error })
      },
    )
    return () => {
      cancelled = true
    }
  }, [repository, attempt])

  const loaded = !!repository && state.source === repository
  useEffect(() => {
    if (!loaded || !repository) return
    repository.save(state.present).catch((error) => console.error('Falha ao salvar os dados.', error))
  }, [repository, loaded, state.present])

  const apply = useCallback((recipe: (data: AppData) => AppData) => dispatch({ type: 'apply', recipe }), [])
  const undo = useCallback(() => dispatch({ type: 'undo' }), [])
  const redo = useCallback(() => dispatch({ type: 'redo' }), [])

  const retry = useCallback(() => setAttempt((n) => n + 1), [])

  return {
    data: state.present,
    loaded,
    error: state.error,
    retry,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
    apply,
    undo,
    redo,
  }
}
