import styles from './CartTrust.module.css'

type Props = {
  phone: { label: string; href: string } | null
  whatsappHref: string | null
}

/**
 * Кому позвонить, если страшно нажимать, — одной строкой под кнопкой (владелец 07.12: многие клиенты в
 * возрасте, боятся мошенников). Где вводится карта и от кого придёт счёт — строкой выше, в CartSummary.
 * Лайни здесь нет: она сидит в углу, как на всех страницах (владелец 30.12.2026).
 */
export function CartTrust({ phone, whatsappHref }: Props) {
  if (!phone && !whatsappHref) return null
  return (
    <section className={styles.help} aria-label="Есть вопрос">
      {phone && (
        <a href={phone.href} className={styles.link}>
          {phone.label}
        </a>
      )}
      {whatsappHref && (
        <a href={whatsappHref} target="_blank" rel="noopener" className={styles.link}>
          WhatsApp
        </a>
      )}
    </section>
  )
}
