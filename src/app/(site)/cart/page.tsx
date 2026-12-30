import type { Metadata } from 'next'
import { Suspense } from 'react'
import { CartView } from '@/components/CartView/CartView'
import { PageShell } from '@/components/PageShell/PageShell'
import { getContacts } from '@/lib/contacts'
import { invoiceAccess, loadRequisites } from '@/lib/invoice'
import { cms } from '@/lib/payload'

export const metadata: Metadata = {
  title: 'Корзина',
  // Страница оформления — не для поиска.
  robots: { index: false, follow: true },
}

/**
 * Корзина: курсы лежат в браузере посетителя, страница пересчитывает их на сервере и оформляет
 * заказ шагами. Здесь — только то, что нужно знать заранее: кому звонить, кто продавец, выдаётся
 * ли счёт PDF сразу.
 */
export default async function CartPage() {
  const payload = await cms()
  const [contacts, invoice] = await Promise.all([getContacts(), loadRequisites(payload)])
  const contact = {
    seller: invoice.requisites.name,
    phone: contacts.callPhone,
    whatsappHref: contacts.whatsappHref,
    hours: contacts.hours,
  }
  return (
    <PageShell>
      {/* Пока корзина не загрузилась, Лайни в углу не выскакивает (data-checkout, CartView). */}
      <Suspense fallback={<div data-checkout="wait" />}>
        <CartView contact={contact} invoiceReady={invoiceAccess(invoice) !== 'off'} />
      </Suspense>
    </PageShell>
  )
}
