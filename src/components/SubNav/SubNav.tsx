import { MapPin, Phone } from 'lucide-react'
import type { Contacts } from '@/lib/contacts'
import { Container } from '../Container/Container'
import { NavLinks } from '../NavLinks/NavLinks'
import styles from './SubNav.module.css'

/**
 * Вторая строка шапки (от 960 px, как на cad.kz): разделы сайта слева; справа адрес (от 1200 px)
 * и телефоны. Тише первой строки и уезжает вместе со страницей — закреплена только первая.
 * Сюда же потом встанет выбор языка.
 */
export function SubNav({ contacts }: { contacts: Contacts }) {
  return (
    <div className={styles.subnav}>
      <Container className={styles.row}>
        <NavLinks />
        <section className={styles.contacts} aria-label="Адрес и телефоны">
          {contacts.address && (
            <span className={styles.address}>
              <MapPin size={16} strokeWidth={1.75} aria-hidden="true" />
              {contacts.address}
            </span>
          )}
          {contacts.phones.map((phone) => (
            <a key={phone.href} href={phone.href} className={styles.phone}>
              <Phone size={16} strokeWidth={1.75} aria-hidden="true" />
              {phone.label}
            </a>
          ))}
        </section>
      </Container>
    </div>
  )
}
