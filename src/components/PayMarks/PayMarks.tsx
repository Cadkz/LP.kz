import { CreditCard, FileText, QrCode, ReceiptText } from 'lucide-react'
import type { CartMethod } from '@/domain/cartOrder.mjs'
import styles from './PayMarks.module.css'

/**
 * Значок способа оплаты и подписи платёжных систем у варианта в корзине (просьба владельца 08.12:
 * «не хватает иконок Kaspi, Halyk, Visa / Mastercard»). Пока — значок Lucide и названия систем
 * текстом; официальные логотипы (их выдают Halyk и Kaspi Pay партнёрам) встанут сюда же.
 */
const MARKS: Record<CartMethod, { icon: typeof CreditCard; names: string[] }> = {
  card: { icon: CreditCard, names: ['Visa', 'Mastercard', 'Halyk'] },
  kaspi: { icon: QrCode, names: ['Kaspi.kz'] },
  'kaspi-credit': { icon: ReceiptText, names: ['Kaspi · 12 мес.'] },
  invoice: { icon: FileText, names: ['Счёт PDF'] },
  none: { icon: FileText, names: [] },
}

export function PayIcon({ method }: { method: CartMethod }) {
  const Icon = MARKS[method].icon
  return (
    <span className={styles.icon} aria-hidden>
      <Icon size={20} strokeWidth={1.75} />
    </span>
  )
}

export function PayMarks({ method, months }: { method: CartMethod; months?: number | null }) {
  const names = MARKS[method].names.map((name) =>
    method === 'kaspi-credit' && months ? `Kaspi · ${months} мес.` : name,
  )
  if (!names.length) return null
  return (
    <span className={styles.marks}>
      {names.map((name) => (
        <span key={name} className={styles.mark}>
          {name}
        </span>
      ))}
    </span>
  )
}
