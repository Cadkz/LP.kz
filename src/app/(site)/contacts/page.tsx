import type { Metadata } from 'next'
import { ContactsView } from '@/components/ContactsView/ContactsView'
import { getContacts } from '@/lib/contacts'

export const metadata: Metadata = {
  title: 'Контакты',
  description: 'Телефоны, WhatsApp, почта и адрес учебного центра «Лайн-Практик» в Астане.',
  alternates: { canonical: '/contacts' },
}

export default async function ContactsPage() {
  return <ContactsView contacts={await getContacts()} />
}
