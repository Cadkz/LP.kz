'use client'

import { type FormEvent, useEffect, useRef, useState } from 'react'
import { waitingKinds } from '@/domain/cart.mjs'
import { emailOptional } from '@/domain/cartOrder.mjs'
import { astanaToday } from '@/domain/courseSchedule.mjs'
import { invoiceTime, lastPayDay, payUntil, untilText } from '@/domain/invoiceTime.mjs'
import { refundBrief, refundTerms } from '@/domain/refundRules.mjs'
import type { CartLine } from '@/lib/cart'
import { cartAction } from '@/lib/cartAction'
import { type KnownBuyer, readCartMemory, useCartMemory } from '@/lib/cartMemory'
import { focusFirstError } from '@/lib/formFocus'
import type { PromoState } from '@/lib/sales/promo'
import { useCabinetBuyer } from '@/lib/useCabinetBuyer'
import { useCart } from '@/lib/useCart'
import { draftToken, useCartDraft } from '@/lib/useCartDraft'
import { useCartSubmit } from '@/lib/useCartSubmit'
import { useSameOrder } from '@/lib/useSameOrder'
import { CartConsent } from '../CartConsent/CartConsent'
import type { CartDoneResult } from '../CartDone/CartDone'
import { CartItems } from '../CartItems/CartItems'
import { CartListeners } from '../CartListeners/CartListeners'
import { CartMobileBar } from '../CartMobileBar/CartMobileBar'
import { CartPayMode } from '../CartPayMode/CartPayMode'
import { CartPayment } from '../CartPayment/CartPayment'
import { CartPromo } from '../CartPromo/CartPromo'
import { CartSame } from '../CartSame/CartSame'
import { CartSummary } from '../CartSummary/CartSummary'
import { OrderBuyer } from '../OrderBuyer/OrderBuyer'
import { requestFieldStyles as field, RequestField } from '../RequestField/RequestField'
import styles from './CartForm.module.css'

export type CartContact = {
  seller: string
  phone: { label: string; href: string } | null
  whatsappHref: string | null
  /** Часы работы из «Контактов» — когда придёт счёт Kaspi. */
  hours: string | null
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
 * 1 — курсы, места и «вся сумма или бронь», 2 — ваши данные, 3 — кто будет учиться (организация вписывает
 * сотрудников после оплаты), 4 — как оплатить; справа (на телефоне — внизу) итог, согласие с офертой у кнопки, что будет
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
  const { submit, errors, clearErrors, busy, result } = useCartSubmit(onRefresh)
  const { sums, paidLines } = cart
  // Вписанное раньше в этой вкладке; корзина из письма — главнее.
  const [known, setKnown] = useState<KnownBuyer>(() => ({
    ...readCartMemory().buyer,
    ...initialBuyer,
  }))
  const [comment] = useState(() => readCartMemory().comment)
  const waiting = waitingKinds(cart.lines)
  const paid = paidLines.length > 0
  const company = cart.buyerType === 'company'
  const steps = { listeners: paid ? 3 : 0, payment: paid ? (company ? 3 : 4) : 0 }
  const invoiceAt = invoiceTime(new Date(), contact.hours)
  const restUntil = payUntil(
    paidLines.map((line) => ({ start: line.start, rest: line.bookingFee })),
    astanaToday(),
  )
  const count = (key: string) => cart.seats[key] ?? 1
  const full = paidLines.reduce((sum, line) => sum + (line.price ?? 0) * count(line.key), 0)
  const fee = paidLines.reduce(
    (sum, line) => sum + (line.bookingFee ?? line.price ?? 0) * count(line.key),
    0,
  )
  // Старты разные — общей даты нет: у каждого курса свой остаток и свой срок.
  const booked = paidLines.filter((line) => line.price && line.bookingFee)
  const restByCourse =
    restUntil || booked.length < 2
      ? []
      : booked.map((line) => ({
          key: line.key,
          title: line.title,
          rest: ((line.price ?? 0) - (line.bookingFee ?? 0)) * count(line.key),
          until: untilText(lastPayDay(line.start, astanaToday())),
        }))
  // Что вернём, если передумают, — по полной цене каждого курса, а не по внесённой части.
  const refundInput = {
    courses: paidLines.flatMap((line) =>
      line.start && line.price
        ? [{ title: line.title, start: line.start, price: line.price * count(line.key) }]
        : [],
    ),
    days: cancelDays,
    paid: cart.payMode === 'booking' ? fee : full,
    booking: cart.payMode === 'booking' && fee < full,
    today: astanaToday(),
  }
  const form = useRef<HTMLFormElement>(null)
  useCartDraft(form, cart, promo)
  useCartMemory(form, cart)
  useCabinetBuyer(form)
  const same = useSameOrder(form, lines)

  useEffect(() => {
    if (result)
      onDone({ ...result, waiting: waitingKinds(lines), placedAt: new Date().toISOString() })
  }, [result, onDone, lines])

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
          removed={cart.removed}
          onSeats={cart.setSeats}
          onRemove={cart.remove}
          onKeep={cart.keepOnly}
          onUndo={cart.undo}
          payMode={
            cart.canBook && fee < full ? (
              <CartPayMode
                value={cart.payMode}
                full={full}
                booking={fee}
                restUntil={restUntil}
                restByCourse={restByCourse}
                credit={cart.method === 'kaspi-credit'}
                onChange={cart.setPayMode}
              />
            ) : null
          }
        />
        <OrderBuyer
          step={2}
          title="Ваши данные"
          type={cart.buyerType}
          onType={(type) => {
            // Поля организации появляются и исчезают — вписанное в них берём из памяти вкладки.
            setKnown(readCartMemory().buyer)
            cart.setBuyer(type)
            clearErrors()
          }}
          seatsOnly={paid}
          errors={errors}
          emailOptional={emailOptional(cart.lines)}
          application={!paid}
          initial={known}
        />
        <CartListeners
          step={steps.listeners}
          lines={company ? [] : paidLines}
          itemIndex={(key) => cart.lines.findIndex((line) => line.key === key)}
          seats={cart.seats}
          listenersOf={cart.listenersOf}
          buyerType={cart.buyerType}
          errors={errors}
          onChange={cart.setListener}
        />
        {paid && !company && sums.waiting > 0 && (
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
          invoiceAt={invoiceAt}
          cardOnline={cardOnline}
          invoiceReady={invoiceReady}
          error={errors.payment}
        />
        <details
          className={styles.comment}
          open={Boolean(errors.comment) || Boolean(comment) || undefined}
        >
          <summary className={styles.commentToggle}>+ Добавить комментарий</summary>
          <RequestField
            id="comment"
            label={paid ? 'Комментарий к заказу' : 'Комментарий к заявке'}
            error={errors.comment}
          >
            <textarea
              id="comment"
              name="comment"
              rows={3}
              maxLength={1000}
              defaultValue={comment}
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
          action={
            cartAction({
              method: cart.method,
              paid,
              payNow: sums.payNow,
              cardOnline,
              invoiceReady,
              booking: cart.payMode === 'booking',
            }).short
          }
          busy={busy}
          sum={sums.payNow > 0 ? sums.payNow : sums.afterConfirm > 0 ? sums.afterConfirm : null}
        />
      </div>
      <div className={styles.aside}>
        <CartSummary
          count={cart.lines.length}
          payNow={sums.payNow}
          afterConfirm={sums.afterConfirm}
          rest={sums.rest}
          invoiceAt={invoiceAt}
          waiting={waiting}
          waitingCount={sums.waiting}
          method={cart.method}
          monthly={cart.monthly}
          bonus={cart.bonus}
          discount={cart.discount}
          cardOnline={cardOnline}
          invoiceReady={invoiceReady}
          booking={cart.payMode === 'booking'}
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
          refund={refundTerms(refundInput)}
          refundBrief={refundBrief(refundInput)}
          same={same && <CartSame order={same} named={cart.lines.length > 1} />}
          consent={
            // Заявка ↔ заказ: тексты разные, поэтому отметку под другим текстом не переносим.
            <CartConsent key={paid ? 'order' : 'apply'} paid={paid} error={errors.consent} />
          }
        />
      </div>
    </form>
  )
}
