'use client'

import { type FormEvent, useState } from 'react'
import { bookingFee, cartSums, installmentPlan, type PayMode } from '@/domain/cart.mjs'
import { ORDER_CONSENT_TEXT } from '@/domain/order.mjs'
import type { CartLine } from '@/lib/cartPreview'
import { formatKzt } from '@/lib/format'
import { Button, ButtonLink } from '../Button/Button'
import { CartItem } from '../CartItem/CartItem'
import { CartListeners, EMPTY_LISTENER, type Listener } from '../CartListeners/CartListeners'
import { type CartMethod, CartPayment, cartMethods } from '../CartPayment/CartPayment'
import { CartSummary } from '../CartSummary/CartSummary'
import { EmptyState } from '../EmptyState/EmptyState'
import { OrderBuyer } from '../OrderBuyer/OrderBuyer'
import { requestFieldStyles as field, RequestField } from '../RequestField/RequestField'
import styles from './CartForm.module.css'

type Props = { items: { line: CartLine; seats: number }[]; preview: boolean }

const firstSeats = (items: Props['items']) =>
  Object.fromEntries(items.map(({ line, seats }) => [line.key, seats]))

const firstListeners = (items: Props['items']) =>
  Object.fromEntries(
    items.map(({ line }, index) => [line.key, [{ ...EMPTY_LISTENER, self: index === 0 }]]),
  )

/**
 * Корзина: курсы с путями, слушатели (только у оплачиваемых), покупатель, способ оплаты,
 * комментарий и согласие; справа — итог и кнопка. Суммы здесь — только показ, считает сервер.
 */
export function CartForm({ items, preview }: Props) {
  const [lines, setLines] = useState(items.map((item) => item.line))
  const [seats, setSeats] = useState<Record<string, number>>(() => firstSeats(items))
  const [listeners, setListeners] = useState<Record<string, Listener[]>>(() =>
    firstListeners(items),
  )
  const [modes, setModes] = useState<Record<string, PayMode>>({})
  const [buyerType, setBuyerType] = useState<'person' | 'company'>('person')
  const [method, setMethod] = useState<CartMethod>('card')
  const [notice, setNotice] = useState<string | null>(null)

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

  function changeSeats(key: string, value: number) {
    setSeats((prev) => ({ ...prev, [key]: value }))
    setNotice(null)
  }

  function changeListener(key: string, index: number, patch: Partial<Listener>) {
    setListeners((prev) => {
      const list = [...(prev[key] ?? [])]
      list[index] = { ...(list[index] ?? EMPTY_LISTENER), ...patch }
      return { ...prev, [key]: list }
    })
  }

  function changeBuyer(type: 'person' | 'company') {
    setBuyerType(type)
    setMethod(type === 'company' ? 'invoice' : 'card')
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!preview) return
    const pay =
      chosen === 'card' && sums.payNow > 0
        ? `откроется оплата картой Halyk на ${formatKzt(sums.payNow)}, `
        : ''
    setNotice(
      `Показ: в настоящей корзине здесь ${pay}менеджеру уйдёт одна сделка с ${lines.length} строками, а вам — письмо с номером заказа.`,
    )
  }

  if (lines.length === 0)
    return (
      <EmptyState
        text="Корзина пуста. Добавьте курс со страницы курса — кнопкой «В корзину»."
        actions={
          <>
            <ButtonLink href="/courses">Перейти в каталог</ButtonLink>
            {preview && (
              <Button variant="outline" onClick={() => setLines(items.map((item) => item.line))}>
                Вернуть пример
              </Button>
            )}
          </>
        }
      />
    )

  return (
    <form className={styles.layout} onSubmit={onSubmit} noValidate>
      <div className={styles.main}>
        <section className={styles.items} aria-label="Курсы в корзине">
          {lines.map((line) => (
            <CartItem
              key={line.key}
              line={line}
              seats={seats[line.key] ?? 1}
              mode={modes[line.key] ?? 'full'}
              onSeats={(value) => changeSeats(line.key, value)}
              onMode={(value) => {
                setModes((prev) => ({ ...prev, [line.key]: value }))
                setNotice(null)
              }}
              onRemove={() => setLines((prev) => prev.filter((item) => item.key !== line.key))}
            />
          ))}
        </section>
        <OrderBuyer type={buyerType} onType={changeBuyer} errors={{}} />
        <CartListeners
          lines={paidLines}
          seats={seats}
          values={listeners}
          buyerType={buyerType}
          onChange={changeListener}
        />
        {paidLines.length > 0 && sums.waiting > 0 && (
          <p className={styles.muted}>
            У курсов в резерве и заявок слушателей уточнит менеджер — сейчас их вписывать не нужно.
          </p>
        )}
        <CartPayment
          lines={paidLines}
          seats={seats}
          modes={modes}
          buyerType={buyerType}
          value={chosen}
          onChange={setMethod}
          payNow={sums.payNow}
        />
        <RequestField id="comment" label="Комментарий к заказу">
          <textarea
            id="comment"
            name="comment"
            rows={3}
            maxLength={1000}
            className={`${field.input} ${field.textarea}`}
          />
        </RequestField>
        <label className={styles.consent}>
          <input type="checkbox" name="consent" className={styles.check} />
          <span>
            {ORDER_CONSENT_TEXT}{' '}
            <a href="/about/oferta" target="_blank" rel="noreferrer">
              Договор-оферта
            </a>
          </span>
        </label>
      </div>
      <div className={styles.aside}>
        <CartSummary
          count={lines.length}
          payNow={sums.payNow}
          afterConfirm={sums.afterConfirm}
          rest={sums.rest}
          waiting={sums.waiting}
          method={chosen}
          monthly={monthly}
          preview={preview}
          notice={notice}
        />
      </div>
    </form>
  )
}
