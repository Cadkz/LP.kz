'use client'

import { useCallback, useRef, useState } from 'react'
import { isPaidPath } from '@/domain/cart.mjs'
import { validateCartFields } from '@/domain/cartOrder.mjs'
import { track } from '@/lib/analytics'
import type { CartReply } from '../components/CartDone/CartDone'
import { EMPTY_LISTENER } from '../components/CartListeners/CartListeners'
import { forgetCartMemory } from './cartMemory'
import { rememberOrder } from './cartOrders'
import { orderPayPath, parsePayPath, startHalykPay } from './halykPay'
import type { CartState } from './useCart'
import { forgetDraft } from './useCartDraft'

/** Форма → заказ: строки корзины со слушателями, покупатель из полей, способ оплаты. */
function collect(form: HTMLFormElement, cart: CartState) {
  const data = new FormData(form)
  const value = (name: string) => String(data.get(name) ?? '')
  return {
    items: cart.lines.map((line) => {
      const seats = cart.seats[line.key] ?? 1
      const list = cart.listenersOf(line.key)
      return {
        course: line.slug,
        launch: line.launchId,
        seats,
        mode: cart.modes[line.key] ?? 'full',
        // Организация вписывает сотрудников после оплаты — сейчас нужно только число мест.
        listeners:
          isPaidPath(line.path) && cart.buyerType === 'person'
            ? Array.from({ length: seats }, (_, index) => {
                const person = list[index] ?? EMPTY_LISTENER
                return index === 0 && person.self
                  ? { self: true }
                  : { name: person.name, phone: person.phone, email: person.email }
              })
            : [],
      }
    }),
    buyer: {
      type: cart.buyerType,
      name: value('buyer.name'),
      phone: value('buyer.phone'),
      email: value('buyer.email'),
      company: value('buyer.company'),
      bin: value('buyer.bin'),
      address: value('buyer.address'),
    },
    payment: cart.method,
    comment: value('comment'),
    consent: data.get('consent') === 'on',
  }
}

/**
 * Отправка заказа из корзины: проверка теми же правилами, что на сервере, ключ повтора на попытку
 * (повторное нажатие не создаёт второй заказ), сверка сумм. Изменились цены или даты — сервер
 * говорит об этом, корзина пересчитывается и просит нажать ещё раз.
 */
export function useCartSubmit(onChanged: () => void) {
  const key = useRef<string | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<CartReply | null>(null)

  async function submit(
    form: HTMLFormElement,
    cart: CartState,
    extra: { promo: string; draft: string | null },
  ) {
    const data = collect(form, cart)
    const checked = validateCartFields(data, cart.lines)
    if (!checked.ok) {
      // К первому полю с ошибкой ведёт корзина (CartForm), когда поля уже отмечены красным.
      setErrors({ ...checked.errors, form: 'Проверьте поля, отмеченные красным.' })
      track('form_error')
      return
    }
    key.current ??= crypto.randomUUID()
    setBusy(true)
    setErrors({})
    try {
      const response = await fetch('/api/cart', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          ...data,
          expected: { payNow: cart.sums.payNow, total: cart.sums.total },
          page: '/cart',
          idempotencyKey: key.current,
          promo: extra.promo || undefined,
          draft: extra.draft ?? undefined,
        }),
      })
      const reply = await response.json().catch(() => ({}))
      if (response.ok) {
        forgetDraft()
        forgetCartMemory()
        if (reply.number && reply.key) rememberOrder({ number: reply.number, key: reply.key })
        setResult(reply)
        // Оплата картой на сайте: сразу на страницу Halyk Bank. Не вышло — в итоге есть кнопка.
        const pay = typeof reply.pay === 'string' ? parsePayPath(reply.pay) : null
        const started = pay ? await startHalykPay(pay.number, pay.key) : null
        // Банк не принимает карты — на странице заказа объясняем и предлагаем счёт в Kaspi.kz.
        if (pay && started?.state === 'refused')
          window.location.assign(orderPayPath(pay.number, pay.key))
      } else if (reply.status === 'price_changed' || reply.status === 'changed') {
        onChanged()
        setErrors({
          form:
            reply.error ??
            'Цена или даты курса изменились — проверьте новые суммы и нажмите кнопку ещё раз.',
        })
      } else if (reply.status === 'key_conflict') {
        key.current = null
        setErrors({ form: 'Данные изменились после прошлой отправки. Нажмите ещё раз.' })
      } else if (reply.errors)
        setErrors({
          ...reply.errors,
          form: reply.errors.form ?? 'Проверьте поля, отмеченные красным.',
        })
      else setErrors({ form: reply.error ?? 'Не удалось отправить. Повторите через минуту.' })
    } catch {
      setErrors({ form: 'Нет связи с сайтом. Проверьте интернет и отправьте ещё раз.' })
    } finally {
      setBusy(false)
    }
  }

  // Физлицо ↔ организация: поля другие, прежние ошибки к ним не относятся (аудит 25.12.2026, № 34).
  const clearErrors = useCallback(() => setErrors({}), [])

  return { submit, errors, clearErrors, busy, result }
}
