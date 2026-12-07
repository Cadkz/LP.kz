'use client'

import { useState } from 'react'
import { bookingFee, cartSums, installmentPlan, type PayMode } from '@/domain/cart.mjs'
import type { Listener } from '../components/CartListeners/CartListeners'
import { type CartMethod, cartMethods } from '../components/CartPayment/CartPayment'
import type { CartLine } from './cartPreview'

export type CartItemInput = { line: CartLine; seats: number }

const EMPTY: Listener = { name: '', phone: '', email: '', self: false }

/**
 * Состояние корзины в браузере: курсы, места, полностью/бронь, слушатели, покупатель, способ
 * оплаты, последний убранный курс (для «Вернуть»). Суммы — только показ, считает сервер.
 */
export function useCart(items: CartItemInput[]) {
  const [lines, setLines] = useState(items.map((item) => item.line))
  const [seats, setSeats] = useState<Record<string, number>>(() =>
    Object.fromEntries(items.map(({ line, seats: n }) => [line.key, n])),
  )
  const [listeners, setListeners] = useState<Record<string, Listener[]>>(() =>
    Object.fromEntries(
      items.map(({ line }, index) => [line.key, [{ ...EMPTY, self: index === 0 }]]),
    ),
  )
  const [modes, setModes] = useState<Record<string, PayMode>>({})
  const [buyerType, setBuyerType] = useState<'person' | 'company'>('person')
  const [method, setMethod] = useState<CartMethod>('card')
  const [removed, setRemoved] = useState<{ line: CartLine; index: number } | null>(null)

  const paidLines = lines.filter((line) => line.path === 'pay' || line.path === 'confirm')
  const sums = cartSums(
    lines.map((line) => ({
      ...line,
      seats: seats[line.key] ?? 1,
      mode: modes[line.key] ?? 'full',
    })),
  )
  const methods = cartMethods(buyerType, paidLines)
  const chosen = methods.includes(method) ? method : (methods[0] ?? 'card')
  const monthly =
    chosen === 'kaspi-credit'
      ? paidLines.reduce((sum, line) => {
          if (!line.price || !line.installment) return sum
          const count = seats[line.key] ?? 1
          const fee = modes[line.key] === 'booking' ? (bookingFee(line.price) ?? 0) : 0
          return sum + installmentPlan(line.price, count, line.installment, fee * count).monthly
        }, 0) || null
      : null

  return {
    lines,
    seats,
    listeners,
    modes,
    buyerType,
    method: chosen,
    removed,
    paidLines,
    sums,
    monthly,
    setMethod,
    setSeats: (key: string, value: number) => setSeats((prev) => ({ ...prev, [key]: value })),
    setMode: (key: string, value: PayMode) => setModes((prev) => ({ ...prev, [key]: value })),
    setListener: (key: string, index: number, patch: Partial<Listener>) =>
      setListeners((prev) => {
        const list = [...(prev[key] ?? [])]
        list[index] = { ...(list[index] ?? EMPTY), ...patch }
        return { ...prev, [key]: list }
      }),
    setBuyer: (type: 'person' | 'company') => {
      setBuyerType(type)
      setMethod(type === 'company' ? 'invoice' : 'card')
    },
    remove: (key: string) => {
      const index = lines.findIndex((line) => line.key === key)
      const line = lines[index]
      if (!line) return
      setRemoved({ line, index })
      setLines((prev) => prev.filter((item) => item.key !== key))
    },
    undo: () => {
      if (!removed) return
      setLines((prev) => {
        const next = [...prev]
        next.splice(Math.min(removed.index, next.length), 0, removed.line)
        return next
      })
      setRemoved(null)
    },
    reset: () => {
      setLines(items.map((item) => item.line))
      setRemoved(null)
    },
  }
}
