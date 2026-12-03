'use client'

import { useRef, useState } from 'react'
import { validateOrderFields } from '@/domain/order.mjs'

export type OrderDoneResult = {
  number: string
  total: number
  payment: 'kaspi' | 'kaspi-credit' | 'card' | 'invoice'
  email: string
  crm: 'sent' | 'queued' | 'demo'
  mode: 'demo' | 'live'
  mailed: boolean | null
  invoice: string | null
}

type Limits = { installment: boolean; seatsMax: number }

/** Поля формы → заказ: покупатель, слушатели по номерам, способ оплаты. */
function collect(form: FormData, seats: number) {
  const value = (name: string) => String(form.get(name) ?? '')
  const buyerType = value('buyer.type') === 'company' ? 'company' : 'person'
  const listeners = Array.from({ length: seats }, (_, index) =>
    index === 0 && buyerType === 'person' && form.get('listeners.0.self') === 'on'
      ? { self: true }
      : {
          name: value(`listeners.${index}.name`),
          phone: value(`listeners.${index}.phone`),
          email: value(`listeners.${index}.email`),
        },
  )
  return {
    launch: Number(value('launch')),
    seats,
    buyer: {
      type: buyerType,
      name: value('buyer.name'),
      phone: value('buyer.phone'),
      email: value('buyer.email'),
      company: value('buyer.company'),
      bin: value('buyer.bin'),
      address: value('buyer.address'),
    },
    listeners,
    payment: value('payment'),
    comment: value('comment'),
    consent: form.get('consent') === 'on',
  }
}

/**
 * Отправка заказа: проверка теми же правилами, что на сервере, ключ повтора на попытку (повторное
 * нажатие не создаёт второй заказ), сверка суммы. Если цена изменилась, сервер присылает новую —
 * форма показывает её и просит подтвердить ещё раз.
 */
export function useOrderSubmit(page: string) {
  const key = useRef<string | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<OrderDoneResult | null>(null)
  const [newPrice, setNewPrice] = useState<number | null>(null)

  async function submit(form: HTMLFormElement, seats: number, total: number, limits: Limits) {
    const data = collect(new FormData(form), seats)
    const checked = validateOrderFields(data, limits)
    if (!checked.ok) {
      setErrors(checked.errors)
      form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
      return
    }
    key.current ??= crypto.randomUUID()
    setBusy(true)
    setErrors({})
    try {
      const response = await fetch('/api/order', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...data, expectedTotal: total, page, idempotencyKey: key.current }),
      })
      const reply = await response.json().catch(() => ({}))
      if (response.ok) setResult(reply)
      else if (reply.status === 'price_changed') {
        setNewPrice(reply.price)
        setErrors({
          form: 'Цена курса изменилась — проверьте новую сумму и нажмите «Оформить заказ» ещё раз.',
        })
      } else if (reply.status === 'key_conflict') {
        key.current = null
        setErrors({ form: 'Данные изменились после прошлой отправки. Нажмите ещё раз.' })
      } else if (reply.errors) setErrors(reply.errors)
      else setErrors({ form: reply.error ?? 'Не удалось оформить заказ. Повторите через минуту.' })
    } catch {
      setErrors({ form: 'Нет связи с сайтом. Проверьте интернет и отправьте ещё раз.' })
    } finally {
      setBusy(false)
    }
  }

  return { submit, errors, busy, result, newPrice }
}
