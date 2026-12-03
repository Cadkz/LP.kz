'use client'

import { type FormEvent, useState } from 'react'
import { ORDER_CONSENT_TEXT, orderTotal, paymentMethods } from '@/domain/order.mjs'
import type { OrderLaunch } from '@/lib/orderContext'
import { useOrderSubmit } from '@/lib/useOrderSubmit'
import { Button } from '../Button/Button'
import { OrderBuyer } from '../OrderBuyer/OrderBuyer'
import { OrderDone } from '../OrderDone/OrderDone'
import { OrderLaunchPick } from '../OrderLaunchPick/OrderLaunchPick'
import { OrderListeners } from '../OrderListeners/OrderListeners'
import { OrderPayment } from '../OrderPayment/OrderPayment'
import { OrderTotal } from '../OrderTotal/OrderTotal'
import { requestFieldStyles as field, RequestField } from '../RequestField/RequestField'
import styles from './OrderForm.module.css'

type Props = {
  launches: OrderLaunch[]
  chosen: number
  /** Срок рассрочки Kaspi у курса; null — рассрочки нет. */
  installment: number | null
  /** Счёт PDF выдаётся сразу (реквизиты подтверждены или тестовая копия). */
  invoiceReady: boolean
  page: string
}

/**
 * Оформление заказа (ТЗ): даты и места, покупатель (физлицо или организация), слушатели — по блоку
 * на место, способ оплаты, итог. Сумму считает и сверяет сервер; здесь — только показ.
 */
export function OrderForm({ launches, chosen, installment, invoiceReady, page }: Props) {
  const [launchId, setLaunchId] = useState(chosen)
  const [seats, setSeats] = useState(1)
  const [buyerType, setBuyerType] = useState<'person' | 'company'>('person')
  const [payment, setPayment] = useState<string>('kaspi')
  const { submit, errors, busy, result, newPrice } = useOrderSubmit(page)
  const launch = launches.find((item) => item.id === launchId) ?? launches[0]
  if (!launch) return null
  const price = newPrice ?? launch.price
  const total = orderTotal(price, seats)
  const methods = paymentMethods(buyerType, Boolean(installment))

  function changeBuyer(type: 'person' | 'company') {
    setBuyerType(type)
    setPayment(type === 'company' ? 'invoice' : 'kaspi')
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void submit(event.currentTarget, seats, total, {
      installment: Boolean(installment),
      seatsMax: launch?.seatsMax ?? 1,
    })
  }

  if (result) return <OrderDone result={result} />
  return (
    <form className={styles.form} onSubmit={onSubmit} noValidate>
      <OrderLaunchPick
        launches={launches}
        launch={launch}
        seats={seats}
        onLaunch={(id) => {
          setLaunchId(id)
          const next = launches.find((item) => item.id === id)
          if (next && seats > next.seatsMax) setSeats(next.seatsMax)
        }}
        onSeats={setSeats}
        error={errors.seats}
      />
      <OrderBuyer type={buyerType} onType={changeBuyer} errors={errors} />
      <OrderListeners seats={seats} buyerType={buyerType} errors={errors} />
      <OrderPayment
        methods={methods}
        value={payment}
        onChange={setPayment}
        total={total}
        months={installment}
        invoiceReady={invoiceReady}
        error={errors.payment}
      />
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
      <OrderTotal price={price} seats={seats} total={total} />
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
      {(errors.form || errors.listeners) && (
        <p className={styles.error} role="alert">
          {errors.form ?? errors.listeners}
        </p>
      )}
      <Button type="submit" disabled={busy}>
        {busy ? 'Оформляю…' : 'Оформить заказ'}
      </Button>
    </form>
  )
}
