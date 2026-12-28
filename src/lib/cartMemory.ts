'use client'

import { type RefObject, useEffect, useRef } from 'react'
import type { CartMethod } from '@/domain/cartOrder.mjs'
import type { Listener } from '../components/CartListeners/CartListeners'
import type { CartState } from './useCart'

const KEY = 'lp.cart.form.v1'

const FIELDS = ['name', 'phone', 'email', 'company', 'bin', 'address'] as const
export type KnownBuyer = Partial<Record<(typeof FIELDS)[number], string>>

/** Что вписали в корзине: поля покупателя, комментарий, слушатели, кто платит и чем. */
export type CartMemory = {
  type: 'person' | 'company'
  method: CartMethod | null
  buyer: KnownBuyer
  comment: string
  listeners: Record<string, Listener[]>
}

const EMPTY: CartMemory = { type: 'person', method: null, buyer: {}, comment: '', listeners: {} }

const METHODS: readonly CartMethod[] = ['card', 'kaspi', 'kaspi-credit', 'invoice']

const isObject = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value)
const text = (value: unknown) => (typeof value === 'string' ? value.slice(0, 1000) : '')

function readListeners(raw: unknown): CartMemory['listeners'] {
  if (!isObject(raw)) return {}
  return Object.fromEntries(
    Object.entries(raw).flatMap(([key, list]) =>
      Array.isArray(list)
        ? [
            [
              key,
              list.filter(isObject).map((item) => ({
                name: text(item.name),
                phone: text(item.phone),
                email: text(item.email),
                self: item.self === true,
              })),
            ] as const,
          ]
        : [],
    ),
  )
}

/**
 * Вписанное в корзине (аудит 28.12.2026, № 1): обновили страницу или сходили на страницу курса —
 * заново набирать не нужно. Только в этой вкладке (sessionStorage) и до оформления заказа. Согласие
 * не помним: его человек каждый раз ставит сам.
 */
export function readCartMemory(): CartMemory {
  try {
    const raw: unknown = JSON.parse(sessionStorage.getItem(KEY) || 'null')
    if (!isObject(raw)) return EMPTY
    const buyer = isObject(raw.buyer) ? raw.buyer : {}
    return {
      type: raw.type === 'company' ? 'company' : 'person',
      method: METHODS.find((method) => method === raw.method) ?? null,
      buyer: Object.fromEntries(FIELDS.map((name) => [name, text(buyer[name])])),
      comment: text(raw.comment),
      listeners: readListeners(raw.listeners),
    }
  } catch {
    return EMPTY
  }
}

function write(memory: CartMemory) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(memory))
  } catch {
    // Хранилище закрыто (приватный режим): вписанное живёт до обновления страницы.
  }
}

/** Заказ оформлен или человек вышел из кабинета — вписанное больше не нужно. */
export function forgetCartMemory() {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    // Нечего стирать.
  }
}

/** У курса поменялась группа — ключ строки другой, слушатели остаются при нём. */
export function moveCartMemory(from: string, to: string) {
  const memory = readCartMemory()
  const { [from]: list, ...rest } = memory.listeners
  if (list) write({ ...memory, listeners: { [to]: list, ...rest } })
}

/** Помнит форму: поля — при каждом вводе, выбор и слушателей — при каждом изменении корзины. */
export function useCartMemory(form: RefObject<HTMLFormElement | null>, cart: CartState) {
  const { buyerType: type, picked: method, listeners } = cart
  const state = useRef({ type, method, listeners })
  state.current = { type, method, listeners }

  useEffect(() => {
    const element = form.current
    if (!element) return
    const save = () => {
      const data = new FormData(element)
      const known = readCartMemory().buyer
      write({
        ...state.current,
        // Полей организации у частного лица на странице нет — прежнее вписанное не теряем.
        buyer: Object.fromEntries(
          FIELDS.map((name) => {
            const value = data.get(`buyer.${name}`)
            return [name, typeof value === 'string' ? value : (known[name] ?? '')]
          }),
        ),
        comment: text(data.get('comment')),
      })
    }
    element.addEventListener('input', save)
    return () => element.removeEventListener('input', save)
  }, [form])

  useEffect(() => {
    const memory = readCartMemory()
    write({ ...memory, type, method, listeners })
  }, [type, method, listeners])
}
