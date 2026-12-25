import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { PeopleView } from '@/components/PeopleView/PeopleView'
import { placeHeld } from '@/domain/orderMoney.mjs'
import { getContacts } from '@/lib/contacts'
import { orderByKey } from '@/lib/halyk'
import { peopleCourses } from '@/lib/orderPeople'
import { cms } from '@/lib/payload'

export const metadata: Metadata = {
  title: 'Кто будет учиться',
  robots: { index: false, follow: false },
}

type Props = {
  params: Promise<{ number: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

/** Организация вписывает сотрудников после оплаты: ссылка из письма об оплате (номер + ключ). */
export default async function PeoplePage({ params, searchParams }: Props) {
  const { number } = await params
  const query = await searchParams
  const key = typeof query.key === 'string' ? query.key : ''
  const order = await orderByKey(await cms(), decodeURIComponent(number), key)
  if (order?.buyer.type !== 'company') notFound()
  const contacts = await getContacts()
  return (
    <PeopleView
      number={order.number}
      orderKey={key}
      company={order.buyer.company ?? ''}
      paid={placeHeld(order)}
      courses={peopleCourses(order)}
      phone={contacts.callPhone}
    />
  )
}
