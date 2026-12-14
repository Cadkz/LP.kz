'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'
import { cartKey, readCartEntry } from '@/domain/cart.mjs'
import type { CartChange } from '@/lib/cart'
import { useCartQuote } from '@/lib/useCartQuote'
import { ButtonLink } from '../Button/Button'
import { CartDone, type CartDoneResult } from '../CartDone/CartDone'
import { type CartContact, CartForm } from '../CartForm/CartForm'
import { useCartStore } from '../CartProvider/CartProvider'
import { EmptyState } from '../EmptyState/EmptyState'
import styles from './CartView.module.css'

type Props = { contact: CartContact; invoiceReady: boolean }

/** Что изменилось в корзине, пока курс в ней лежал, — словами. */
function changeText(change: CartChange) {
  if (change.kind === 'gone')
    return change.title
      ? `Курс «${change.title}» уже лежит в корзине на другие даты — оставили одну строку.`
      : 'Один из курсов больше не продаётся на сайте — убрали его из корзины.'
  return change.period
    ? `У курса «${change.title}» даты изменились: теперь ${change.period}.`
    : `У курса «${change.title}» пока нет дат — оставили как заявку, менеджер подберёт группу.`
}

/** `/cart?add=revit-bazovyy:123` — положить курс (прежние ссылки /order и письма). */
function useAddFromAddress() {
  const params = useSearchParams()
  const router = useRouter()
  const { ready, add } = useCartStore()
  const wanted = params.get('add')
  useEffect(() => {
    if (!ready || !wanted) return
    const [course, launch] = wanted.split(':')
    const entry = readCartEntry({ course, launch: Number(launch) || null })
    if (entry) add(entry)
    router.replace('/cart')
  }, [ready, wanted, add, router])
}

/**
 * Страница корзины: курсы из браузера посетителя → пересчёт на сервере → оформление шагами.
 * Если пока курс лежал в корзине, его сняли с сайта, запуск прошёл или появились даты, корзина
 * поправится сама и скажет об этом. После заказа корзина очищается.
 */
export function CartView({ contact, invoiceReady }: Props) {
  const store = useCartStore()
  const { quote, error, refresh } = useCartQuote(store.entries, store.ready)
  const [notices, setNotices] = useState<string[]>([])
  const [done, setDone] = useState<CartDoneResult | null>(null)
  useAddFromAddress()

  const { move, remove, clear } = store
  useEffect(() => {
    if (!quote?.changes.length) return
    for (const change of quote.changes) {
      if (change.kind === 'gone') remove(change.key)
      else {
        const line = quote.lines.find((item) => item.key === change.to)
        move(change.key, { launch: line?.launchId ?? null })
      }
    }
    setNotices((prev) => [...new Set([...prev, ...quote.changes.map(changeText)])])
  }, [quote, move, remove])

  const onDone = useCallback(
    (result: CartDoneResult) => {
      setDone(result)
      clear()
    },
    [clear],
  )

  if (done) return <CartDone result={done} />
  if (store.ready && !store.entries.length)
    return (
      <EmptyState
        mascot="empty-cart"
        text="Корзина пуста. Выберите курс в каталоге и нажмите «Записаться на курс» на странице курса."
        actions={
          <>
            <ButtonLink href="/courses">Перейти в каталог</ButtonLink>
            <ButtonLink href="/schedule" variant="outline">
              Расписание
            </ButtonLink>
          </>
        }
      />
    )
  if (error)
    return (
      <EmptyState
        text={`${error}. Курсы в корзине сохранены — попробуйте ещё раз.`}
        actions={<ButtonLink href="/cart">Обновить страницу</ButtonLink>}
      />
    )
  if (!store.ready || !quote) return <p className={styles.loading}>Считаем корзину…</p>

  const keys = new Set(store.entries.map(cartKey))
  const lines = quote.lines.filter((line) => keys.has(line.key))
  return (
    <>
      {notices.length > 0 && (
        <ul className={styles.notices} role="status">
          {notices.map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ul>
      )}
      {lines.length > 0 ? (
        <CartForm
          lines={lines}
          cancelDays={quote.cancelDays}
          cardOnline={quote.cardOnline}
          invoiceReady={invoiceReady}
          contact={contact}
          onRefresh={refresh}
          onDone={onDone}
        />
      ) : (
        <p className={styles.loading}>Считаем корзину…</p>
      )}
    </>
  )
}
