import { FileText, Phone, ShieldCheck } from 'lucide-react'
import type { CartMethod } from '../CartPayment/CartPayment'
import { WhatsappIcon } from '../icons/icons'
import styles from './CartTrust.module.css'

type Props = {
  method: CartMethod
  /** Продавец из «Реквизитов для счёта»: ТОО «Лайн-Практик». */
  seller: string
  phone: { label: string; href: string } | null
  whatsappHref: string | null
}

/** Где и от кого придёт оплата — чтобы человек узнал её и не принял за мошенников. */
function safety(method: CartMethod, seller: string) {
  const from = seller ? ` от ${seller}` : ''
  switch (method) {
    case 'card':
      return 'Карту вводите на странице Halyk Bank — номер карты мы не видим и не храним.'
    case 'invoice':
      return `Счёт${from} — с реквизитами и договором-офертой, оплата с расчётного счёта.`
    default:
      return `Счёт придёт в приложение Kaspi.kz${from} — проверьте название перед оплатой.`
  }
}

/**
 * Почему платить не страшно — у кнопки оплаты (владелец 07.12: многие клиенты в возрасте,
 * боятся мошенников). Только правда: где вводится карта, какие документы придут, кому позвонить.
 */
export function CartTrust({ method, seller, phone, whatsappHref }: Props) {
  return (
    <ul className={styles.list}>
      <li className={styles.item}>
        <ShieldCheck size={20} strokeWidth={1.75} aria-hidden className={styles.icon} />
        <span>{safety(method, seller)}</span>
      </li>
      <li className={styles.item}>
        <FileText size={20} strokeWidth={1.75} aria-hidden className={styles.icon} />
        <span>Номер заказа и подтверждение оплаты придут на почту.</span>
      </li>
      {(phone || whatsappHref) && (
        <li className={styles.item}>
          <Phone size={20} strokeWidth={1.75} aria-hidden className={styles.icon} />
          <span>
            Сомневаетесь — позвоните{' '}
            {phone && (
              <a href={phone.href} className={styles.link}>
                {phone.label}
              </a>
            )}
            {phone && whatsappHref && ' или '}
            {whatsappHref && (
              <a href={whatsappHref} target="_blank" rel="noopener" className={styles.link}>
                <WhatsappIcon size={16} aria-hidden /> напишите в WhatsApp
              </a>
            )}
            . Поможем оформить.
          </span>
        </li>
      )}
    </ul>
  )
}
