import type { Metadata } from 'next'
import { CartPreviewView } from '@/components/CartPreviewView/CartPreviewView'
import { getCartPreview } from '@/lib/cartPreview'
import { getContacts } from '@/lib/contacts'
import { loadRequisites } from '@/lib/invoice'
import { cms } from '@/lib/payload'

export const metadata: Metadata = {
  title: 'Корзина — показ',
  // Временная страница для согласования вида корзины — не для поиска.
  robots: { index: false, follow: false },
}

/** Показ корзины владельцу: настоящие курсы, по одному на каждый путь. Удалить после согласования. */
export default async function CartPreviewPage() {
  const [items, contacts, invoice] = await Promise.all([
    getCartPreview(),
    getContacts(),
    cms().then(loadRequisites),
  ])
  const contact = {
    seller: invoice.requisites.name,
    phone: contacts.phones[0] ?? null,
    whatsappHref: contacts.whatsappHref,
  }
  return <CartPreviewView items={items} contact={contact} />
}
