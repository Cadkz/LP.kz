'use client'

import { useEffect, useState } from 'react'
import type { CartEntry } from '@/domain/cart.mjs'
import type { CartQuote } from './cart'

/**
 * Пересчёт корзины на сервере при каждом изменении курсов или мест: браузер шлёт только ID,
 * цены, пути, бронь и рассрочка приходят с сервера. `refresh` — пересчитать ещё раз (сервер
 * сказал, что цены изменились).
 */
export function useCartQuote(entries: CartEntry[], ready: boolean, promo = '') {
  const [quote, setQuote] = useState<CartQuote | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  // Пересчитываем только при смене курсов и запусков: места и бронь цену строки не меняют.
  const shape = JSON.stringify(entries.map((entry) => [entry.course, entry.launch]))

  // biome-ignore lint/correctness/useExhaustiveDependencies: shape — снимок курсов и запусков, attempt перезапускает пересчёт по просьбе, promo — промокод из корзины
  useEffect(() => {
    if (!ready) return
    const items = JSON.parse(shape).map(([course, launch]: [string, number | null]) => ({
      course,
      launch,
    }))
    if (!items.length) {
      setQuote({ lines: [], changes: [], cancelDays: 0, cardOnline: false, promo: null })
      return
    }
    const controller = new AbortController()
    setError('')
    fetch('/api/cart/quote', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ items, promo: promo || undefined }),
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || 'Не удалось пересчитать корзину')
        setQuote(data)
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted)
          setError(reason instanceof Error ? reason.message : 'Нет связи с сайтом')
      })
    return () => controller.abort()
  }, [shape, ready, attempt, promo])

  return { quote, error, refresh: () => setAttempt((value) => value + 1) }
}
