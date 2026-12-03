import type { Metadata } from 'next'
import { ContactsView } from '@/components/ContactsView/ContactsView'
import { getContacts } from '@/lib/contacts'
import { pageMetadata } from '@/lib/seo'

/** Описание для поиска с адресом и первым телефоном из «Контакты и подвал». */
export async function generateMetadata(): Promise<Metadata> {
  const contacts = await getContacts()
  const facts = [
    contacts.address ? `адрес: ${contacts.address.replace(/\s+/g, ' ').trim()}` : null,
    contacts.phones[0] ? `телефон ${contacts.phones[0].label}` : null,
    contacts.hours,
  ].filter((fact) => typeof fact === 'string')
  const line = facts.join(', ')
  return pageMetadata({
    title: 'Контакты',
    description: [
      'Учебный центр «Лайн-Практик» в Астане.',
      line ? `${line[0].toUpperCase()}${line.slice(1)}.` : 'Телефоны, WhatsApp, почта и адрес.',
    ].join(' '),
    path: '/contacts',
  })
}

export default async function ContactsPage() {
  return <ContactsView contacts={await getContacts()} />
}
