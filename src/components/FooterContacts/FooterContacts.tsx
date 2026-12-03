import type { Contacts } from '@/lib/contacts'
import { socialIcons, socialNames, TelegramIcon, WhatsappIcon } from '../icons/icons'
import styles from './FooterContacts.module.css'

/** Контакты в подвале: телефоны и почта, адрес и часы, строка значков мессенджеров и соцсетей. */
export function FooterContacts({ contacts }: { contacts: Contacts }) {
  return (
    <div className={styles.contacts}>
      <div className={styles.numbers}>
        {contacts.phones.map((phone) => (
          <a key={phone.href} href={phone.href} className={styles.phone}>
            {phone.label}
          </a>
        ))}
        {contacts.email && (
          <a href={`mailto:${contacts.email}`} className={styles.mail}>
            {contacts.email}
          </a>
        )}
      </div>
      {(contacts.address || contacts.hours) && (
        <p className={styles.place}>
          {contacts.address && <span>{contacts.address}</span>}
          {contacts.hours && <span>{contacts.hours}</span>}
        </p>
      )}
      <div className={styles.icons}>
        {contacts.whatsappHref && (
          <a
            href={contacts.whatsappHref}
            className={styles.icon}
            target="_blank"
            rel="noreferrer"
            aria-label="Написать в WhatsApp"
          >
            <WhatsappIcon size={20} />
          </a>
        )}
        {contacts.telegramHref && (
          <a
            href={contacts.telegramHref}
            className={styles.icon}
            target="_blank"
            rel="noreferrer"
            aria-label="Написать в Telegram"
          >
            <TelegramIcon size={20} />
          </a>
        )}
        {contacts.socials.map(({ network, url }) => {
          if (!(network in socialIcons)) return null
          const key = network as keyof typeof socialIcons
          const Icon = socialIcons[key]
          return (
            <a
              key={url}
              href={url}
              className={styles.icon}
              target="_blank"
              rel="noreferrer"
              aria-label={socialNames[key]}
            >
              <Icon size={20} />
            </a>
          )
        })}
      </div>
    </div>
  )
}
