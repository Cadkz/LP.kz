'use client'

import { EVENTS, type SiteEvent } from '@/domain/analytics.mjs'

type Params = { course?: string; value?: number; number?: string }

type Counters = Window & {
  ym?: (id: number, action: string, goal: string, params?: object) => void
  gtag?: (command: string, name: string, params?: object) => void
  fbq?: (command: string, name: string, params?: object) => void
  __lpMetrika?: string
}

/**
 * Событие сайта для счётчиков (GROWTH 4): Яндекс Метрика — цель, GA4 — событие с суммой в тенге,
 * Meta — стандартное событие пикселя. Счётчика нет (номер не вписан в админке) — ничего не
 * происходит. Ошибка счётчика сайт не ломает.
 */
export function track(event: SiteEvent, params: Params = {}) {
  if (typeof window === 'undefined') return
  const counters = window as Counters
  const info = EVENTS[event]
  const money = params.value ? { value: params.value, currency: 'KZT' } : {}
  try {
    if (counters.ym && counters.__lpMetrika)
      counters.ym(Number(counters.__lpMetrika), 'reachGoal', info.goal, {
        ...money,
        ...(params.course ? { course: params.course } : {}),
        ...(params.number ? { order: params.number } : {}),
      })
  } catch {
    // Счётчик не загрузился или заблокирован — сайт работает дальше.
  }
  try {
    counters.gtag?.('event', event, {
      ...money,
      ...(params.number ? { transaction_id: params.number } : {}),
      ...(params.course ? { items: [{ item_id: params.course }] } : {}),
    })
  } catch {
    // То же для GA4.
  }
  try {
    if (info.meta)
      counters.fbq?.('track', info.meta, {
        ...money,
        ...(params.course ? { content_ids: [params.course], content_type: 'product' } : {}),
      })
  } catch {
    // То же для пикселя Meta.
  }
}

/** Событие один раз за сеанс браузера (например, оплата заказа при повторном открытии страницы). */
export function trackOnce(id: string, event: SiteEvent, params: Params = {}) {
  try {
    const key = `lp.track.${event}.${id}`
    if (sessionStorage.getItem(key)) return
    sessionStorage.setItem(key, '1')
  } catch {
    // Хранилище закрыто — считаем как есть.
  }
  track(event, params)
}
