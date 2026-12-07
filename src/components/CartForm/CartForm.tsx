'use client'

import { type FormEvent, useState } from 'react'
import { ORDER_CONSENT_TEXT } from '@/domain/order.mjs'
import { formatKzt } from '@/lib/format'
import { type CartItemInput, useCart } from '@/lib/useCart'
import { Button, ButtonLink } from '../Button/Button'
import { CartItems } from '../CartItems/CartItems'
import { CartListeners } from '../CartListeners/CartListeners'
import { CartMobileBar } from '../CartMobileBar/CartMobileBar'
import { CartPayment } from '../CartPayment/CartPayment'
import { CartSummary } from '../CartSummary/CartSummary'
import { EmptyState } from '../EmptyState/EmptyState'
import { OrderBuyer } from '../OrderBuyer/OrderBuyer'
import { requestFieldStyles as field, RequestField } from '../RequestField/RequestField'
import styles from './CartForm.module.css'

export type CartContact = {
  seller: string
  phone: { label: string; href: string } | null
  whatsappHref: string | null
}

type Props = { items: CartItemInput[]; preview: boolean; contact: CartContact }

/**
 * Корзина шагами с номерами (владелец 07.12: понятно и без ошибок для неопытных покупателей):
 * 1 — курсы и места, 2 — ваши данные, 3 — кто будет учиться, 4 — как оплатить; справа — итог,
 * что будет дальше, почему платить безопасно. Суммы здесь — только показ, считает сервер.
 */
export function CartForm({ items, preview, contact }: Props) {
  const cart = useCart(items)
  const [notice, setNotice] = useState<string | null>(null)
  const { sums, paidLines } = cart
  const paid = paidLines.length > 0
  const steps = { listeners: paid ? 3 : 0, payment: paid ? 4 : 0 }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!preview) return
    const pay =
      cart.method === 'card' && sums.payNow > 0
        ? `откроется оплата картой Halyk на ${formatKzt(sums.payNow)}, `
        : ''
    setNotice(
      `Показ: в настоящей корзине здесь ${pay}менеджеру уйдёт одна сделка с ${cart.lines.length} строками, а вам — письмо с номером заказа.`,
    )
  }

  if (cart.lines.length === 0)
    return (
      <EmptyState
        text="Корзина пуста. Добавьте курс со страницы курса — кнопкой «В корзину»."
        actions={
          <>
            <ButtonLink href="/courses">Перейти в каталог</ButtonLink>
            {preview && (
              <Button variant="outline" onClick={cart.reset}>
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
        <CartItems
          step={1}
          lines={cart.lines}
          seats={cart.seats}
          modes={cart.modes}
          removed={cart.removed?.line ?? null}
          onSeats={(key, value) => {
            cart.setSeats(key, value)
            setNotice(null)
          }}
          onMode={(key, value) => {
            cart.setMode(key, value)
            setNotice(null)
          }}
          onRemove={cart.remove}
          onUndo={cart.undo}
        />
        <OrderBuyer
          step={2}
          title="Ваши данные"
          type={cart.buyerType}
          onType={cart.setBuyer}
          errors={{}}
        />
        <CartListeners
          step={steps.listeners}
          lines={paidLines}
          seats={cart.seats}
          values={cart.listeners}
          buyerType={cart.buyerType}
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
        />
        <RequestField id="comment" label="Комментарий к заказу (если нужно)">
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
          preview={preview}
          notice={notice}
          seller={contact.seller}
          phone={contact.phone}
          whatsappHref={contact.whatsappHref}
        />
      </div>
    </form>
  )
}
