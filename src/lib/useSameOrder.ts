'use client'

import { type RefObject, useEffect, useState } from 'react'
import { normalizePhone } from '@/domain/phone.mjs'
import type { CartLine } from './cart'
import { knownOrders } from './cartOrders'
import type { SameOrder } from './sameOrder'
import { useStudentName } from './studentName'

const DEBOUNCE_MS = 600

/**
 * Прежний заказ на тот же курс (аудит 28.12.2026, № 14). Спрашиваем сервер, только если есть о чём: в этом
 * браузере уже оформляли заказ или человек вошёл в кабинет. Ошибка — подсказки просто нет.
 */
export function useSameOrder(form: RefObject<HTMLFormElement | null>, lines: CartLine[]) {
  const entered = useStudentName() !== null
  const [found, setFound] = useState<SameOrder | null>(null)
  const items = JSON.stringify(lines.map((line) => ({ course: line.slug, launch: line.launchId })))

  useEffect(() => {
    const element = form.current
    const known = knownOrders()
    if (!element || (!known.length && !entered)) return
    let timer: ReturnType<typeof setTimeout> | undefined
    let asked: string | null = null
    const controller = new AbortController()
    const check = () => {
      const phone = normalizePhone(String(new FormData(element).get('buyer.phone') ?? '')) ?? ''
      if (phone === asked) return
      asked = phone
      if (!phone && !entered) return setFound(null)
      fetch('/api/cart/same', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ items: JSON.parse(items), known, phone }),
        signal: controller.signal,
      })
        .then((response) => (response.ok ? response.json() : null))
        .then((data: { order?: SameOrder | null } | null) => {
          if (asked === phone) setFound(data?.order ?? null)
        })
        .catch(() => undefined)
    }
    const schedule = () => {
      clearTimeout(timer)
      timer = setTimeout(check, DEBOUNCE_MS)
    }
    check()
    element.addEventListener('input', schedule)
    return () => {
      clearTimeout(timer)
      controller.abort()
      element.removeEventListener('input', schedule)
    }
  }, [form, items, entered])

  return found
}
