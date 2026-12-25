import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { PayView } from '@/components/PayView/PayView'
import { getContacts } from '@/lib/contacts'
import { checkOrderPayment, dueByCard, halykConfig, lastPayment, orderByKey } from '@/lib/halyk'
import { needsPeople, peoplePath } from '@/lib/orderPeople'
import { cms } from '@/lib/payload'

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
 * Оплата заказа картой: ссылка из корзины и письма (номер + ключ). После страницы банка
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
  if ((back || order.paymentState === 'mismatch') && order.moneyState !== 'paid') {
    await checkOrderPayment(payload, order)
    order = (await orderByKey(payload, order.number, key)) ?? order
  }
  const [attempt, contacts] = await Promise.all([lastPayment(payload, order.id), getContacts()])
  const config = halykConfig()
  return (
    <PayView
      order={order}
      payKey={key}
      back={back === 'ok' || back === 'fail' ? back : null}
      lastState={attempt?.state ?? null}
      due={dueByCard(order)}
      online={config !== null}
      test={config?.mode === 'test'}
      phone={contacts.callPhone}
      people={needsPeople(order) ? peoplePath(order.number, key) : null}
    />
  )
}
