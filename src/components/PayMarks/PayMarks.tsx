import { CreditCard, FileText } from 'lucide-react'
import Image from 'next/image'
import type { CartMethod } from '@/domain/cartOrder.mjs'
import halyk from '../../../public/images/pay/halyk.svg'
import kaspi from '../../../public/images/pay/kaspi.png'
import mastercard from '../../../public/images/pay/mastercard.svg'
import visa from '../../../public/images/pay/visa.svg'
import styles from './PayMarks.module.css'

/** Логотипы платёжных систем — файлы владельца (15.12.2026), на белой плашке и в тёмной теме. */
const CARD_LOGOS = [
  { name: 'Visa', src: visa },
  { name: 'Mastercard', src: mastercard },
  { name: 'Halyk Bank', src: halyk },
]

const isKaspi = (method: CartMethod) => method === 'kaspi' || method === 'kaspi-credit'

/** Значок способа оплаты: у Kaspi — знак банка, у карты и счёта — иконка. */
export function PayIcon({ method }: { method: CartMethod }) {
  if (isKaspi(method))
    return <Image src={kaspi} alt="" width={40} height={40} className={styles.kaspi} />
  const Icon = method === 'card' ? CreditCard : FileText
  return (
    <span className={styles.icon} aria-hidden>
      <Icon size={20} strokeWidth={1.75} />
    </span>
  )
}

/** Чем платят картой и через какой банк: Visa, Mastercard, Halyk. */
export function CardLogos() {
  return (
    <span className={styles.marks}>
      {CARD_LOGOS.map((logo) => (
        <span key={logo.name} className={styles.logo}>
          <Image src={logo.src} alt={logo.name} className={styles.image} />
        </span>
      ))}
    </span>
  )
}

/** Под названием способа: логотипы у карты, срок у рассрочки, «Счёт PDF» у организации. */
export function PayMarks({ method, months }: { method: CartMethod; months?: number | null }) {
  if (method === 'card') return <CardLogos />
  const text =
    method === 'kaspi-credit' && months
      ? `${months} мес.`
      : method === 'invoice'
        ? 'Счёт PDF'
        : null
  if (!text) return null
  return (
    <span className={styles.marks}>
      <span className={styles.mark}>{text}</span>
    </span>
  )
}
