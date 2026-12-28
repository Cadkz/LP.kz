import { Phone } from 'lucide-react'
import { WhatsappIcon } from '../icons/icons'
import styles from './RequestContacts.module.css'

type Props = { phone: { label: string; href: string } | null; whatsapp: string | null }

/** «Быстрее — позвоните или напишите» рядом с формой заявки: вопрос центру и обучение сотрудников. */
export function RequestContacts({ phone, whatsapp }: Props) {
  if (!phone && !whatsapp) return null
  return (
    <div className={styles.box}>
      <p className={styles.label}>Быстрее — позвоните или напишите</p>
      {phone && (
        <a href={phone.href} className={styles.contact}>
          <Phone size={20} strokeWidth={1.75} aria-hidden="true" />
          {phone.label}
        </a>
      )}
      {whatsapp && (
        <a href={whatsapp} className={styles.contact} target="_blank" rel="noreferrer">
          <WhatsappIcon size={20} />
          Написать в WhatsApp
        </a>
      )}
    </div>
  )
}
