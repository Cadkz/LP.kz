import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { OrderView } from '@/components/OrderView/OrderView'
import { invoiceAccess, loadRequisites } from '@/lib/invoice'
import { getOrderContext } from '@/lib/orderContext'
import { cms } from '@/lib/payload'

export const metadata: Metadata = {
  title: 'Оформление заказа',
  // Страница формы — не для поиска.
  robots: { index: false, follow: true },
}

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)

/**
 * Оформление заказа: /order?course=<адрес>&launch=<ID>. Записи у курса нет (статус сменился,
 * у запуска нет цены) — на заявку того вида, что кнопка курса сейчас.
 */
export default async function OrderPage({ searchParams }: Props) {
  const params = await searchParams
  const slug = one(params.course)?.trim() ?? ''
  if (!/^[a-z0-9-]{1,120}$/.test(slug)) redirect('/courses')
  const launch = Number(one(params.launch))
  const context = await getOrderContext(slug, Number.isSafeInteger(launch) ? launch : null)
  if (!context.ok) redirect(context.redirect)
  const payload = await cms()
  const invoiceReady = invoiceAccess(await loadRequisites(payload)) !== 'off'
  return (
    <OrderView
      course={context.course}
      duration={context.duration}
      launches={context.launches}
      chosen={context.chosen}
      installment={context.installment}
      invoiceReady={invoiceReady}
    />
  )
}
