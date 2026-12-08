'use client'

import { type FormEvent, useEffect } from 'react'
import { ORDER_CONSENT_TEXT } from '@/domain/order.mjs'
import type { CartLine } from '@/lib/cart'
import { useCart } from '@/lib/useCart'
import { useCartSubmit } from '@/lib/useCartSubmit'
import type { CartDoneResult } from '../CartDone/CartDone'
import { CartItems } from '../CartItems/CartItems'
import { CartListeners } from '../CartListeners/CartListeners'
import { CartMobileBar } from '../CartMobileBar/CartMobileBar'
import { CartPayment } from '../CartPayment/CartPayment'
import { CartSummary } from '../CartSummary/CartSummary'
import { OrderBuyer } from '../OrderBuyer/OrderBuyer'
import { requestFieldStyles as field, RequestField } from '../RequestField/RequestField'
import styles from './CartForm.module.css'

export type CartContact = {
  seller: string
  phone: { label: string; href: string } | null
  whatsappHref: string | null
}

type Props = {
  lines: CartLine[]
  cancelDays: number
  cardOnline: boolean
  invoiceReady: boolean
  contact: CartContact
  /** Сервер сказал, что цены или даты изменились: пересчитать корзину. */
  onRefresh: () => void
  onDone: (result: CartDoneResult) => void
}

/**
 * Корзина шагами с номерами (владелец 07.12: понятно и без ошибок для неопытных покупателей):
 * 1 — курсы и места, 2 — ваши данные, 3 — кто будет учиться, 4 — как оплатить; справа — итог,
 * что будет дальше, почему платить безопасно. Суммы здесь — показ, считает и сверяет сервер.
 */
export function CartForm({
  lines,
  cancelDays,
  cardOnline,
  invoiceReady,
  contact,
  onRefresh,
  onDone,
}: Props) {
  const cart = useCart(lines)
  const { submit, errors, busy, result } = useCartSubmit(onRefresh)
  const { sums, paidLines } = cart
  const paid = paidLines.length > 0
  const steps = { listeners: paid ? 3 : 0, payment: paid ? 4 : 0 }

  useEffect(() => {
    if (result) onDone(result)
  }, [result, onDone])

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void submit(event.currentTarget, cart)
  }

  return (
    <form className={styles.layout} onSubmit={onSubmit} noValidate>
      <div className={styles.main}>
        <CartItems
          step={1}
          lines={cart.lines}
          seats={cart.seats}
          modes={cart.modes}
          cancelDays={cancelDays}
          errors={errors}
          removed={cart.removed?.title ?? null}
          onSeats={cart.setSeats}
          onMode={cart.setMode}
          onRemove={cart.remove}
          onUndo={cart.undo}
        />
        <OrderBuyer
          step={2}
          title="Ваши данные"
          type={cart.buyerType}
          onType={cart.setBuyer}
          errors={errors}
        />
        <CartListeners
          step={steps.listeners}
          lines={paidLines}
          itemIndex={(key) => cart.lines.findIndex((line) => line.key === key)}
          seats={cart.seats}
          listenersOf={cart.listenersOf}
          buyerType={cart.buyerType}
          errors={errors}
          onChange={cart.setListener}
        />
        {paid && sums.waiting > 0 && (
          <p className={styles.muted}>
            У курсов в резерве и заявок слушателей уточнит менеджер — сейчас их вписывать не нужно.
          </p>
        )}
        <CartPayment
          step={steps.payment}
          lines={paidLines}
          seats={cart.seats}
          modes={cart.modes}
          buyerType={cart.buyerType}
          value={cart.method}
          onChange={cart.setMethod}
          payNow={sums.payNow}
          bonus={cart.bonusMax}
          cardOnline={cardOnline}
          invoiceReady={invoiceReady}
          error={errors.payment}
        />
        <RequestField id="comment" label="Комментарий к заказу (если нужно)" error={errors.comment}>
          <textarea
            id="comment"
            name="comment"
            rows={3}
            maxLength={1000}
            className={`${field.input} ${field.textarea}`}
            aria-invalid={Boolean(errors.comment)}
          />
        </RequestField>
        <label className={styles.consent}>
          <input
            type="checkbox"
            name="consent"
            className={styles.check}
            aria-invalid={Boolean(errors.consent)}
          />
          <span>
            {ORDER_CONSENT_TEXT}{' '}
            <a href="/about/oferta" target="_blank" rel="noreferrer">
              Договор-оферта
            </a>
          </span>
        </label>
        {errors.consent && (
          <p className={styles.error} role="alert">
            {errors.consent}
          </p>
        )}
        <CartMobileBar
          label={sums.payNow > 0 ? 'Оплатить сейчас' : paid ? 'Всего по заказу' : 'Без оплаты'}
          sum={sums.payNow > 0 ? sums.payNow : paid ? sums.total : null}
        />
      </div>
      <div className={styles.aside}>
        <CartSummary
          count={cart.lines.length}
          payNow={sums.payNow}
          afterConfirm={sums.afterConfirm}
          rest={sums.rest}
          waiting={sums.waiting}
          method={cart.method}
          monthly={cart.monthly}
          bonus={cart.bonus}
          discount={cart.discount}
          cardOnline={cardOnline}
          busy={busy}
          error={errors.form ?? null}
          seller={contact.seller}
          phone={contact.phone}
          whatsappHref={contact.whatsappHref}
        />
      </div>
    </form>
  )
}
