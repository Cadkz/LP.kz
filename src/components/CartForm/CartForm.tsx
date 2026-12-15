'use client'

import { type FormEvent, useEffect, useRef } from 'react'
import { bookingShort } from '@/domain/cart.mjs'
import { emailOptional } from '@/domain/cartOrder.mjs'
import { ORDER_CONSENT_TEXT } from '@/domain/order.mjs'
import type { CartLine } from '@/lib/cart'
import { focusFirstError } from '@/lib/formFocus'
import type { PromoState } from '@/lib/sales/promo'
import { useCart } from '@/lib/useCart'
import { draftToken, useCartDraft } from '@/lib/useCartDraft'
import { useCartSubmit } from '@/lib/useCartSubmit'
import type { CartDoneResult } from '../CartDone/CartDone'
import { CartItems } from '../CartItems/CartItems'
import { CartListeners } from '../CartListeners/CartListeners'
import { CartMobileBar } from '../CartMobileBar/CartMobileBar'
import { CartPayment } from '../CartPayment/CartPayment'
import { CartPromo } from '../CartPromo/CartPromo'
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
  /** Промокод: введённый код, ответ сервера, применить другой (пусто — убрать). */
  promo: string
  promoState: PromoState | null
  onPromo: (code: string) => void
  /** Контакты из восстановленной корзины (ссылка «продолжить оформление»). */
  initialBuyer?: { name: string; phone: string; email: string } | null
}

/**
 * Корзина шагами с номерами (владелец 07.12: понятно и без ошибок для неопытных покупателей):
 * 1 — курсы и места, 2 — ваши данные, 3 — кто будет учиться, 4 — как оплатить (способ и «вся
 * сумма или бронь»); справа (на телефоне — внизу) итог, согласие с офертой у кнопки, что будет
 * дальше, почему платить безопасно. Суммы здесь — показ, считает и сверяет сервер.
 */
export function CartForm({
  lines,
  cancelDays,
  cardOnline,
  invoiceReady,
  contact,
  onRefresh,
  onDone,
  promo,
  promoState,
  onPromo,
  initialBuyer,
}: Props) {
  const cart = useCart(lines)
  const { submit, errors, busy, result } = useCartSubmit(onRefresh)
  const { sums, paidLines } = cart
  const paid = paidLines.length > 0
  const steps = { listeners: paid ? 3 : 0, payment: paid ? 4 : 0 }
  // Бронь вернут, если до старта хватает дней; курсов несколько — условия общие для всех.
  const refundable = paidLines.some((line) => line.bookingRefund)
  const form = useRef<HTMLFormElement>(null)
  useCartDraft(form, cart, promo)

  useEffect(() => {
    if (result) onDone(result)
  }, [result, onDone])

  // После «Оформить заказ» с ошибками — к первому полю с ошибкой (на телефоне его не видно).
  useEffect(() => {
    if (form.current && Object.keys(errors).length) focusFirstError(form.current)
  }, [errors])

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void submit(event.currentTarget, cart, { promo, draft: draftToken() })
  }

  return (
    <form ref={form} className={styles.layout} onSubmit={onSubmit} noValidate data-checkout>
      <div className={styles.main}>
        <CartItems
          step={1}
          lines={cart.lines}
          seats={cart.seats}
          modes={cart.modes}
          errors={errors}
          removed={cart.removed?.title ?? null}
          onSeats={cart.setSeats}
          onRemove={cart.remove}
          onUndo={cart.undo}
        />
        <OrderBuyer
          step={2}
          title="Ваши данные"
          type={cart.buyerType}
          onType={cart.setBuyer}
          errors={errors}
          emailOptional={emailOptional(cart.lines)}
          initial={initialBuyer ?? null}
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
          buyerType={cart.buyerType}
          value={cart.method}
          onChange={cart.setMethod}
          payNow={sums.payNow}
          payMode={cart.payMode}
          canBook={cart.canBook}
          cancelDays={cancelDays}
          refundable={refundable}
          onPayMode={cart.setPayMode}
          cardOnline={cardOnline}
          invoiceReady={invoiceReady}
          error={errors.payment}
        />
        <details className={styles.comment} open={Boolean(errors.comment) || undefined}>
          <summary className={styles.commentToggle}>+ Добавить комментарий</summary>
          <RequestField id="comment" label="Комментарий к заказу" error={errors.comment}>
            <textarea
              id="comment"
              name="comment"
              rows={3}
              maxLength={1000}
              className={`${field.input} ${field.textarea}`}
              aria-invalid={Boolean(errors.comment)}
            />
          </RequestField>
        </details>
        <CartMobileBar
          label={
            cart.method === 'kaspi-credit' && sums.payNow > 0
              ? 'Сумма в рассрочку'
              : sums.payNow > 0
                ? 'К оплате сейчас'
                : sums.afterConfirm > 0
                  ? 'После звонка менеджера'
                  : 'Платить сейчас не нужно'
          }
          sum={sums.payNow > 0 ? sums.payNow : sums.afterConfirm > 0 ? sums.afterConfirm : null}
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
          invoiceReady={invoiceReady}
          booking={cart.payMode === 'booking' ? bookingShort(cancelDays, refundable) : null}
          busy={busy}
          error={errors.form ?? null}
          seller={contact.seller}
          phone={contact.phone}
          whatsappHref={contact.whatsappHref}
          promo={
            cart.paidLines.length > 0 ? (
              <CartPromo state={promoState} discount={cart.promoDiscount} onApply={onPromo} />
            ) : null
          }
          consent={
            <div className={styles.consentBox}>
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
            </div>
          }
        />
      </div>
    </form>
  )
}
