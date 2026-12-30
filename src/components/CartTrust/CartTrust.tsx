'use client'

import { useEffect, useState } from 'react'
import { assistantOn, openAssistant } from '@/lib/openAssistant'
import styles from './CartTrust.module.css'

type Props = {
  phone: { label: string; href: string } | null
  whatsappHref: string | null
}

/**
 * Кому позвонить, если страшно нажимать, — одной строкой под кнопкой (владелец 07.12: многие клиенты в
 * возрасте, боятся мошенников). Где вводится карта и от кого придёт счёт — строкой выше, в CartSummary.
 */
export function CartTrust({ phone, whatsappHref }: Props) {
  // Лайни в углу на этой странице нет (закрывала согласие и кнопку, аудит 15.12.2026) — вход здесь.
  const [laini, setLaini] = useState(false)
  useEffect(() => setLaini(assistantOn()), [])
  if (!phone && !whatsappHref && !laini) return null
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
      {laini && (
        <button type="button" className={styles.link} onClick={() => openAssistant()}>
          Лайни
        </button>
      )}
    </section>
  )
}
