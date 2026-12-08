'use client'

import { useState } from 'react'
import {
  type CartEntry,
  cartKey,
  cartSums,
  forBuyer,
  installmentPlan,
  isPaidPath,
  lineBonus,
  type PayMode,
} from '@/domain/cart.mjs'
import { type CartMethod, cartMethods } from '@/domain/cartOrder.mjs'
import { EMPTY_LISTENER, type Listener } from '../components/CartListeners/CartListeners'
import { useCartStore } from '../components/CartProvider/CartProvider'
import type { CartLine } from './cart'

/**
 * Состояние оформления корзины в браузере. Курсы, места и «полностью / бронь» живут в корзине
 * браузера (переживают перезагрузку), слушатели, покупатель и способ оплаты — только на странице.
 * Суммы — показ; заказ считает и сверяет сервер.
 */
export function useCart(source: CartLine[]) {
  const store = useCartStore()
  const [listeners, setListeners] = useState<Record<string, Listener[]>>({})
  const [buyerType, setBuyerType] = useState<'person' | 'company'>('person')
  const [method, setMethod] = useState<CartMethod>('card')
  const [removed, setRemoved] = useState<{ entry: CartEntry; index: number; title: string } | null>(
    null,
  )

  // Организации — цена без наценки вместо бонусов (forBuyer); сервер считает так же.
  const lines = source.map((line) => forBuyer(line, buyerType))
  const byKey = new Map(store.entries.map((entry) => [cartKey(entry), entry]))
  const seats = Object.fromEntries(lines.map((line) => [line.key, byKey.get(line.key)?.seats ?? 1]))
  const modes: Record<string, PayMode> = Object.fromEntries(
    lines.map((line) => [
      line.key,
      line.bookingFee && byKey.get(line.key)?.mode === 'booking' ? 'booking' : 'full',
    ]),
  )
  const paidLines = lines.filter((line) => isPaidPath(line.path))
  const firstPaid = paidLines[0]?.key
  const listenersOf = (key: string): Listener[] =>
    listeners[key] ?? [{ ...EMPTY_LISTENER, self: key === firstPaid }]

  const sums = cartSums(
    lines.map((line) => ({
      path: line.path,
      price: line.price,
      seats: seats[line.key] ?? 1,
      mode: modes[line.key],
      fee: line.bookingFee,
    })),
  )
  const methods = cartMethods(buyerType, lines)
  const chosen = methods.includes(method) ? method : (methods[0] ?? 'none')
  const monthly =
    chosen === 'kaspi-credit'
      ? paidLines.reduce((sum, line) => {
          if (!line.price || !line.installment) return sum
          const count = seats[line.key] ?? 1
          const fee = modes[line.key] === 'booking' ? (line.bookingFee ?? 0) : 0
          return sum + installmentPlan(line.price, count, line.installment, fee * count).monthly
        }, 0) || null
      : null

  // Бонусы (решение 08.12): за оплату без рассрочки — наценка рассрочки на следующие курсы.
  const bonusFor = (method: CartMethod) =>
    paidLines.reduce((sum, line) => sum + lineBonus(line, seats[line.key] ?? 1, method), 0)
  const bonus = bonusFor(chosen)
  /** Сколько бонусов будет при оплате не в рассрочку — подсказка у способов оплаты. */
  const bonusMax = bonusFor('card')

  return {
    lines,
    seats,
    modes,
    listenersOf,
    buyerType,
    method: chosen,
    removed,
    paidLines,
    sums,
    monthly,
    bonus,
    bonusMax,
    discount: lines.reduce(
      (sum, line) => sum + (isPaidPath(line.path) ? line.discount * (seats[line.key] ?? 1) : 0),
      0,
    ),
    setMethod,
    setSeats: (key: string, value: number) => store.update(key, { seats: value }),
    setMode: (key: string, value: PayMode) => store.update(key, { mode: value }),
    setListener: (key: string, index: number, patch: Partial<Listener>) =>
      setListeners((prev) => {
        const list = [...(prev[key] ?? listenersOf(key))]
        list[index] = { ...(list[index] ?? EMPTY_LISTENER), ...patch }
        return { ...prev, [key]: list }
      }),
    setBuyer: (type: 'person' | 'company') => {
      setBuyerType(type)
      setMethod(type === 'company' ? 'invoice' : 'card')
    },
    remove: (key: string) => {
      const index = store.entries.findIndex((entry) => cartKey(entry) === key)
      const entry = store.entries[index]
      if (!entry) return
      setRemoved({ entry, index, title: lines.find((line) => line.key === key)?.title ?? '' })
      store.remove(key)
    },
    undo: () => {
      if (!removed) return
      store.restore(removed.entry, removed.index)
      setRemoved(null)
    },
  }
}

export type CartState = ReturnType<typeof useCart>
