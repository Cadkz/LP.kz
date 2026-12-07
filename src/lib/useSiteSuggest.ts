'use client'

import { useEffect, useState } from 'react'
import { normalizeSearch } from '@/domain/courseSearch.mjs'
import { SUGGEST_MIN } from '@/domain/siteSearch.mjs'
import type { SearchSuggestions } from './siteSearch'

export type SuggestState =
  | { status: 'idle' }
  | { status: 'loading'; result: SearchSuggestions | null }
  | { status: 'done'; result: SearchSuggestions }
  | { status: 'error' }

/** Пауза после последней буквы, прежде чем спрашивать сервер. */
const DEBOUNCE_MS = 200

/**
 * Подсказки поиска для строки в поле: запрос к /api/search через паузу после ввода; старый
 * запрос отменяется, пока прежние подсказки остаются на экране (без мигания).
 */
export function useSiteSuggest(value: string): SuggestState {
  const [state, setState] = useState<SuggestState>({ status: 'idle' })
  const query = normalizeSearch(value).length >= SUGGEST_MIN ? value.trim() : ''

  useEffect(() => {
    if (!query) {
      setState({ status: 'idle' })
      return
    }
    setState((prev) => ({ status: 'loading', result: prev.status === 'done' ? prev.result : null }))
    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`, {
          signal: controller.signal,
        })
        if (!response.ok) throw new Error(String(response.status))
        const result = (await response.json()) as SearchSuggestions
        setState({ status: 'done', result })
      } catch {
        if (!controller.signal.aborted) setState({ status: 'error' })
      }
    }, DEBOUNCE_MS)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [query])

  return state
}
