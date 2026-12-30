import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { PayView } from '@/components/PayView/PayView'
import { cardRefused } from '@/domain/halykEpay.mjs'
import { invoiceTime } from '@/domain/invoiceTime.mjs'
import { getContacts } from '@/lib/contacts'
import { checkOrderPayment, dueByCard, halykConfig, lastPayment, orderByKey } from '@/lib/halyk'
import { canAskKaspi } from '@/lib/orderMoney/kaspi'
import { needsPeople, peoplePath } from '@/lib/orderPeople'
import { orderRefund } from '@/lib/orderRefund'
import { cms } from '@/lib/payload'
import { payNext } from '@/lib/payNext'
import { payWaiting } from '@/lib/payWaiting'
import { groupGone, orderLessons } from '@/lib/sales/lessons'

export const metadata: Metadata = {
  title: 'Оплата курса',
  robots: { index: false, follow: false },
}

type Props = {
  params: Promise<{ number: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)

/**
 * Заказ по ссылке из корзины и письма (номер + ключ): оплата картой, а если платят иначе или это
 * заявка — чего ждать. После страницы банка
 * покупатель возвращается сюда — сервер сам спрашивает банк о платеже, «оплачено» ставит только
 * ответ банка (или его уведомление), а не сам факт возврата.
 */
export default async function PayPage({ params, searchParams }: Props) {
  const { number } = await params
  const query = await searchParams
  const key = one(query.key) ?? ''
  const back = one(query.back)
  const payload = await cms()
  let order = await orderByKey(payload, decodeURIComponent(number), key)
  if (!order) notFound()
  // Попросили счёт в Kaspi, а страница банка осталась открытой: вдруг картой всё же заплатили.
  const kaspiWaits = Boolean(order.kaspiAskedAt) && order.moneyState === 'waiting'
  if ((back || order.paymentState === 'mismatch' || kaspiWaits) && order.moneyState !== 'paid') {
    await checkOrderPayment(payload, order)
    order = (await orderByKey(payload, order.number, key)) ?? order
  }
  const [attempt, contacts] = await Promise.all([lastPayment(payload, order.id), getContacts()])
  const config = halykConfig()
  const gone = await groupGone(payload, order)
  const due = gone ? 0 : dueByCard(order)
  const next = await payNext(payload, order, config ? due : 0)
  const paying = due || (order.received ? 0 : (order.payNow ?? 0))
  const refund = await orderRefund(payload, order, await orderLessons(payload, order), paying)
  return (
    <PayView
      order={order}
      payKey={key}
      back={back === 'ok' || back === 'fail' ? back : null}
      lastState={attempt?.state ?? null}
      refused={cardRefused(attempt, new Date())}
      due={due}
      gone={gone}
      online={config !== null}
      test={config?.mode === 'test'}
      phone={contacts.callPhone}
      people={needsPeople(order) ? peoplePath(order.number, key) : null}
      until={next?.until ?? null}
      kaspiAt={canAskKaspi(order) ? invoiceTime(new Date(), contacts.hours) : null}
      waiting={await payWaiting(payload, order, contacts.hours)}
      next={next?.info ?? null}
      refund={refund}
    />
  )
}
