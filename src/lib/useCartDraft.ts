'use client'

import { type RefObject, useEffect, useRef } from 'react'
import { normalizePhone } from '@/domain/phone.mjs'
import type { CartState } from './useCart'

/** Ключ черновика корзины в браузере: один на корзину, пока не оформлен заказ. */
const DRAFT_KEY = 'lp.cart.draft'
/** Сохраняем не чаще, чем раз в 2 секунды после последней правки. */
const DEBOUNCE_MS = 2000

/** Ключ черновика этой корзины (создаётся при первом вписанном телефоне). */
export function draftToken(create = false): string | null {
  try {
    const found = localStorage.getItem(DRAFT_KEY)
    if (found || !create) return found
    const token = crypto.randomUUID()
    localStorage.setItem(DRAFT_KEY, token)
    return token
  } catch {
    return null
  }
}

/** Заказ оформлен — следующая корзина начнётся с нового черновика. */
export function forgetDraft() {
  try {
    localStorage.removeItem(DRAFT_KEY)
  } catch {
    // Хранилище браузера недоступно — черновик просто не сохранялся.
  }
}

/**
 * Брошенная корзина (GROWTH 3): как только в корзине вписан телефон, сайт тихо сохраняет курсы
 * и контакты. Не оформил заказ за час — письмо «продолжить оформление» и лид менеджеру
 * (сервер, /api/cart/draft и планировщик). Ошибки сохранения покупателю не показываем.
 */
export function useCartDraft(
  form: RefObject<HTMLFormElement | null>,
  cart: CartState,
  promo: string,
) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const last = useRef('')
  const latest = useRef({ cart, promo })
  latest.current = { cart, promo }

  useEffect(() => {
    const element = form.current
    if (!element) return
    const save = () => {
      const data = new FormData(element)
      const value = (name: string) => String(data.get(name) ?? '').trim()
      const phone = value('buyer.phone')
      if (!normalizePhone(phone)) return
      const { cart: current, promo: code } = latest.current
      const body = {
        items: current.lines.map((line) => ({
          course: line.slug,
          launch: line.launchId,
          seats: current.seats[line.key] ?? 1,
          mode: current.modes[line.key] ?? 'full',
        })),
        buyer: {
          type: current.buyerType,
          name: value('buyer.name'),
          phone,
          email: value('buyer.email'),
        },
        promo: code,
        page: '/cart',
      }
      const shape = JSON.stringify(body)
      if (shape === last.current) return
      const token = draftToken(true)
      if (!token) return
      last.current = shape
      void fetch('/api/cart/draft', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...body, token }),
        keepalive: true,
      }).catch(() => {
        last.current = ''
      })
    }
    const schedule = () => {
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(save, DEBOUNCE_MS)
    }
    // Ушёл со страницы — сохранить сразу, не дожидаясь паузы.
    const leave = () => {
      if (document.visibilityState === 'hidden') save()
    }
    element.addEventListener('input', schedule)
    element.addEventListener('change', schedule)
    document.addEventListener('visibilitychange', leave)
    return () => {
      if (timer.current) clearTimeout(timer.current)
      element.removeEventListener('input', schedule)
      element.removeEventListener('change', schedule)
      document.removeEventListener('visibilitychange', leave)
    }
  }, [form])
}
