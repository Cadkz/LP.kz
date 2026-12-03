import { Mail, MapPin, Phone } from 'lucide-react'
import type { Contacts } from '@/lib/contacts'
import { WhatsappIcon } from '../icons/icons'
import styles from './ContactList.module.css'

/** Телефоны, WhatsApp, почта и адрес столбиком: меню на телефоне и страница «Контакты». */
export function ContactList({ contacts }: { contacts: Contacts }) {
  return (
    <ul className={styles.list}>
      {contacts.phones.map((phone) => (
        <li key={phone.href}>
          <a href={phone.href} className={styles.item}>
            <Phone size={20} strokeWidth={1.75} aria-hidden="true" />
            {phone.label}
          </a>
        </li>
      ))}
      {contacts.whatsappHref && (
        <li>
          <a href={contacts.whatsappHref} className={styles.item} target="_blank" rel="noreferrer">
            <WhatsappIcon size={20} />
            Написать в WhatsApp
          </a>
        </li>
      )}
      {contacts.email && (
        <li>
          <a href={`mailto:${contacts.email}`} className={styles.item}>
            <Mail size={20} strokeWidth={1.75} aria-hidden="true" />
            {contacts.email}
          </a>
        </li>
      )}
      {contacts.address && (
        <li className={styles.item}>
          <MapPin size={20} strokeWidth={1.75} aria-hidden="true" />
          <span>
            {contacts.address}
            {contacts.hours && <span className={styles.hours}>{contacts.hours}</span>}
          </span>
        </li>
      )}
    </ul>
  )
}
