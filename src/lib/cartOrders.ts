'use client'

import type { CartDoneResult } from '../components/CartDone/CartDone'

/**
 * Заказы этого браузера (аудит 28.12.2026, № 13 и 14): итог последнего — пока человек не ушёл из корзины,
 * номера и ключи — чтобы подсказать, что такой курс уже оформлен. Ни имён, ни телефонов здесь нет.
 */
const DONE_KEY = 'lp.cart.done.v1'
const KNOWN_KEY = 'lp.orders.v1'
const KNOWN_MAX = 10

export type KnownOrder = { number: string; key: string }

const isObject = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value)

/** Страницу обновили или вернулись на неё кнопкой «Назад» (например, со страницы банка). */
function cameBack() {
  const [entry] = performance.getEntriesByType('navigation')
  const type = entry instanceof PerformanceNavigationTiming ? entry.type : 'navigate'
  return type === 'reload' || type === 'back_forward'
}

/** Итог заказа, оформленного в этой вкладке; человек пришёл в корзину заново — null. */
export function readCartDone(): CartDoneResult | null {
  if (!cameBack()) return null
  try {
    const raw: unknown = JSON.parse(sessionStorage.getItem(DONE_KEY) || 'null')
    // Пишет только сам сайт (keepCartDone), поэтому достаточно узнать свою запись.
    return isObject(raw) && typeof raw.number === 'string' && Array.isArray(raw.waiting)
      ? (raw as CartDoneResult)
      : null
  } catch {
    return null
  }
}

export function keepCartDone(result: CartDoneResult) {
  try {
    sessionStorage.setItem(DONE_KEY, JSON.stringify(result))
  } catch {
    // Хранилище закрыто (приватный режим): итог живёт до обновления страницы.
  }
}

export function forgetCartDone() {
  try {
    sessionStorage.removeItem(DONE_KEY)
  } catch {
    // Нечего стирать.
  }
}

/** Заказы, оформленные в этом браузере: новые сверху. */
export function knownOrders(): KnownOrder[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KNOWN_KEY) || '[]')
    return (Array.isArray(raw) ? raw : []).flatMap((item) =>
      isObject(item) && typeof item.number === 'string' && typeof item.key === 'string'
        ? [{ number: item.number, key: item.key }]
        : [],
    )
  } catch {
    return []
  }
}

export function rememberOrder(order: KnownOrder) {
  try {
    const rest = knownOrders().filter((item) => item.number !== order.number)
    localStorage.setItem(KNOWN_KEY, JSON.stringify([order, ...rest].slice(0, KNOWN_MAX)))
  } catch {
    // Хранилище закрыто — подсказки о таком же заказе просто не будет.
  }
}

/** Человек вышел из кабинета — за этим компьютером может сесть другой. */
export function forgetOrders() {
  forgetCartDone()
  try {
    localStorage.removeItem(KNOWN_KEY)
  } catch {
    // Нечего стирать.
  }
}
