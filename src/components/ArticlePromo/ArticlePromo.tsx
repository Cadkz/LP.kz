import { Mail, Phone } from 'lucide-react'
import type { Contacts } from '@/lib/contacts'
import { ButtonLink } from '../Button/Button'
import { InlineText as Text } from '../InlineText/InlineText'
import { WhatsappIcon } from '../icons/icons'
import styles from './ArticlePromo.module.css'

type Props = {
  title: string
  text: string[]
  button: { label: string; href: string } | null
  contacts: boolean
  /** Контакты из «Контакты и подвал» — показываются, если у блока стоит галочка. */
  site: Contacts
}

/**
 * Рекламный блок в тексте публикации (замена сниппетов старого Битрикса): плашка с заголовком,
 * одной-двумя строками, основной кнопкой сайта и, по галочке, контактами компании.
 */
export function ArticlePromo({ title, text, button, contacts, site }: Props) {
  const { phones, whatsappHref, email } = site
  return (
    <aside className={styles.promo} aria-label={title || undefined}>
      {title && <p className={styles.title}>{title}</p>}
      {text.map((line, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: строки блока не переставляются, повторы возможны
        <p key={i} className={styles.text}>
          <Text text={line} />
        </p>
      ))}
      {(button || contacts) && (
        <div className={styles.actions}>
          {button && <ButtonLink href={button.href}>{button.label}</ButtonLink>}
          {contacts && (
            <ul className={styles.contacts}>
              {phones.map((phone) => (
                <li key={phone.href}>
                  <a href={phone.href} className={styles.contact}>
                    <Phone size={16} strokeWidth={1.75} aria-hidden="true" />
                    {phone.label}
                  </a>
                </li>
              ))}
              {whatsappHref && (
                <li>
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.contact}
                  >
                    <WhatsappIcon size={16} />
                    WhatsApp
                  </a>
                </li>
              )}
              {email && (
                <li>
                  <a href={`mailto:${email}`} className={styles.contact}>
                    <Mail size={16} strokeWidth={1.75} aria-hidden="true" />
                    {email}
                  </a>
                </li>
              )}
            </ul>
          )}
        </div>
      )}
    </aside>
  )
}
