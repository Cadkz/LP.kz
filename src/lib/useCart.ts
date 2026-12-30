'use client'

import { useState } from 'react'
import {
  bookingAllowed,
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
import { readCartMemory } from './cartMemory'

/**
 * Состояние оформления корзины в браузере. Курсы, места и «полностью / бронь» живут в корзине
 * браузера; слушатели, покупатель и способ оплаты — в памяти этой вкладки до оформления (cartMemory).
 * Суммы — показ; заказ считает и сверяет сервер.
 */
export function useCart(source: CartLine[]) {
  const store = useCartStore()
  const [memory] = useState(readCartMemory)
  const [listeners, setListeners] = useState<Record<string, Listener[]>>(memory.listeners)
  const [buyerType, setBuyerType] = useState<'person' | 'company'>(memory.type)
  const [method, setMethod] = useState<CartMethod>(
    memory.method ?? (memory.type === 'company' ? 'invoice' : 'card'),
  )
  const [removed, setRemoved] = useState<{ entry: CartEntry; index: number; title: string }[]>([])

  // Организации — цена без наценки вместо бонусов (forBuyer); сервер считает так же.
  const lines = source.map((line) => forBuyer(line, buyerType))
  const byKey = new Map(store.entries.map((entry) => [cartKey(entry), entry]))
  const seats = Object.fromEntries(lines.map((line) => [line.key, byKey.get(line.key)?.seats ?? 1]))
  const paidLines = lines.filter((line) => isPaidPath(line.path))
  const methods = cartMethods(buyerType, lines)
  const chosen = methods.includes(method) ? method : (methods[0] ?? 'none')
  // «Вся сумма или бронь» — один выбор на заказ (аудит 14.12): вся сумма, пока
  // человек сам не выбрал бронь (владелец 30.12.2026); у организаций и в рассрочку брони нет (bookingAllowed). Выбор стоит
  // под курсом, до способа оплаты (25.12): при рассрочке он виден, а бронь в нём возвращает карту.
  const canBook = buyerType === 'person' && paidLines.some((line) => line.bookingFee && line.price)
  const payMode: PayMode =
    canBook &&
    bookingAllowed(buyerType, chosen) &&
    paidLines.some((line) => line.bookingFee && byKey.get(line.key)?.mode === 'booking')
      ? 'booking'
      : 'full'
  const modes: Record<string, PayMode> = Object.fromEntries(
    lines.map((line) => [line.key, line.bookingFee && payMode === 'booking' ? 'booking' : 'full']),
  )
  // Чаще всего человек учится сам — «Я сам(а)» у первого слушателя каждого курса (14.12).
  const listenersOf = (key: string): Listener[] =>
    listeners[key] ?? [{ ...EMPTY_LISTENER, self: true }]

  /** Убрать курсы, запомнив места, — для «Вернуть». */
  function take(chosen: (entry: CartEntry) => boolean) {
    const list = store.entries.flatMap((entry, index) =>
      chosen(entry)
        ? [{ entry, index, title: lines.find((line) => line.key === cartKey(entry))?.title ?? '' }]
        : [],
    )
    if (!list.length) return
    setRemoved(list)
    for (const { entry } of list) store.remove(cartKey(entry))
  }

  const sums = cartSums(
    lines.map((line) => ({
      path: line.path,
      price: line.price,
      seats: seats[line.key] ?? 1,
      mode: modes[line.key],
      fee: line.bookingFee,
    })),
  )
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

  return {
    lines,
    seats,
    modes,
    payMode,
    canBook,
    listeners,
    listenersOf,
    buyerType,
    /** Что выбрал человек; method — то, что из этого подходит курсам в корзине. */
    picked: method,
    method: chosen,
    /** Названия убранных курсов — для строки «Вернуть». */
    removed: removed.map(({ title }) => title),
    paidLines,
    sums,
    monthly,
    bonus,
    promoDiscount: paidLines.reduce((sum, line) => sum + line.promoOff * (seats[line.key] ?? 1), 0),
    discount: lines.reduce(
      (sum, line) => sum + (isPaidPath(line.path) ? line.discount * (seats[line.key] ?? 1) : 0),
      0,
    ),
    setMethod,
    setSeats: (key: string, value: number) => store.update(key, { seats: value }),
    setPayMode: (value: PayMode) => {
      if (value === 'booking' && !bookingAllowed(buyerType, chosen)) setMethod('card')
      for (const line of paidLines) if (line.bookingFee) store.update(line.key, { mode: value })
    },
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
    remove: (key: string) => take((entry) => cartKey(entry) === key),
    /** «Оставить только этот»: убираем остальные; «Вернуть» возвращает всё на свои места. */
    keepOnly: (key: string) => take((entry) => cartKey(entry) !== key),
    undo: () => {
      for (const { entry, index } of removed) store.restore(entry, index)
      setRemoved([])
    },
  }
}

export type CartState = ReturnType<typeof useCart>
