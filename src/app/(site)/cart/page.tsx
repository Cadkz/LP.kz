import type { Metadata } from 'next'
import { Suspense } from 'react'
import { CartView } from '@/components/CartView/CartView'
import { PageIntro } from '@/components/PageIntro/PageIntro'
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
    phone: contacts.phones[0] ?? null,
    whatsappHref: contacts.whatsappHref,
  }
  return (
    <PageShell>
      <PageIntro
        title="Корзина"
        lead="Четыре шага: курсы и места, ваши данные, кто будет учиться, как оплатить. У каждого курса написано, что будет дальше, справа — итог и кому позвонить, если есть вопросы."
      />
      <Suspense>
        <CartView contact={contact} invoiceReady={invoiceAccess(invoice) !== 'off'} />
      </Suspense>
    </PageShell>
  )
}
