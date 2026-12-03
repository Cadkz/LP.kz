import { Mail, MapPin, Phone } from 'lucide-react'
import type { Contacts } from '@/lib/contacts'
import { Container } from '../Container/Container'
import { WhatsappIcon } from '../icons/icons'
import styles from './TopBar.module.css'

/**
 * Верхняя тёмная полоса шапки (от 960 px, как на старом l-p.kz): адрес и часы слева, телефоны,
 * почта и WhatsApp справа. Уезжает вместе со страницей; закреплена только строка с меню.
 */
export function TopBar({ contacts }: { contacts: Contacts }) {
  return (
    <div className={styles.bar}>
      <Container className={styles.inner}>
        <p className={styles.place}>
          {contacts.address && (
            <span className={styles.item}>
              <MapPin size={16} strokeWidth={1.75} aria-hidden="true" />
              {contacts.address}
            </span>
          )}
          {contacts.hours && <span className={styles.muted}>{contacts.hours}</span>}
        </p>
        <div className={styles.links}>
          {contacts.phones.map((phone) => (
            <a key={phone.href} href={phone.href} className={styles.item}>
              <Phone size={16} strokeWidth={1.75} aria-hidden="true" />
              {phone.label}
            </a>
          ))}
          {contacts.email && (
            <a href={`mailto:${contacts.email}`} className={styles.item}>
              <Mail size={16} strokeWidth={1.75} aria-hidden="true" />
              {contacts.email}
            </a>
          )}
          {contacts.whatsappHref && (
            <a
              href={contacts.whatsappHref}
              className={styles.item}
              target="_blank"
              rel="noreferrer"
            >
              <WhatsappIcon size={16} />
              WhatsApp
            </a>
          )}
        </div>
      </Container>
    </div>
  )
}
