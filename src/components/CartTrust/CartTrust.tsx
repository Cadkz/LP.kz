'use client'

import { FileText, MessageCircleQuestion, Phone, ShieldCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { CartMethod } from '@/domain/cartOrder.mjs'
import { assistantOn, openAssistant } from '@/lib/openAssistant'
import { WhatsappIcon } from '../icons/icons'
import styles from './CartTrust.module.css'

type Props = {
  method: CartMethod
  cardOnline: boolean
  /** Только заявки без дат: почту можно не вписывать. */
  emailOptional: boolean
  /** Продавец из «Реквизитов для счёта»: ТОО «Лайн-Практик». */
  seller: string
  phone: { label: string; href: string } | null
  whatsappHref: string | null
}

/** Где и от кого придёт оплата — чтобы человек узнал её и не принял за мошенников. */
function safety(method: CartMethod, seller: string, cardOnline: boolean) {
  const from = seller ? ` от ${seller}` : ''
  switch (method) {
    case 'card':
      return cardOnline
        ? 'Безопасная оплата через Halyk Bank.'
        : 'Ссылку на оплату пришлёт менеджер. Безопасная оплата через Halyk Bank.'
    case 'none':
      return 'Это заявка, а не покупка: договор-оферту сейчас принимать не нужно.'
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
export function CartTrust(props: Props) {
  const { method, cardOnline, emailOptional, seller, phone, whatsappHref } = props
  // Лайни в углу на этой странице нет (закрывала согласие и кнопку, аудит 15.12.2026) — вход здесь.
  const [laini, setLaini] = useState(false)
  useEffect(() => setLaini(assistantOn()), [])
  return (
    <ul className={styles.list}>
      <li className={styles.item}>
        <ShieldCheck size={20} strokeWidth={1.75} aria-hidden className={styles.icon} />
        <span>{safety(method, seller, cardOnline)}</span>
      </li>
      <li className={styles.item}>
        <FileText size={20} strokeWidth={1.75} aria-hidden className={styles.icon} />
        <span>
          {method === 'none'
            ? emailOptional
              ? 'Впишете почту — пришлём на неё подтверждение.'
              : 'Подтверждение придёт на почту.'
            : 'Подтверждение и даты курса придут на почту.'}
        </span>
      </li>
      {(phone || whatsappHref) && (
        <li className={styles.item}>
          <Phone size={20} strokeWidth={1.75} aria-hidden className={styles.icon} />
          <span>
            Сомневаетесь — позвоните{' '}
            {phone && (
              <a href={phone.href} className={`${styles.link} ${styles.up}`}>
                {phone.label}
              </a>
            )}
            {phone && whatsappHref && ' или '}
            {whatsappHref && (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener"
                className={`${styles.link} ${styles.down}`}
              >
                <WhatsappIcon size={16} aria-hidden /> напишите в WhatsApp
              </a>
            )}
            . Поможем оформить.
          </span>
        </li>
      )}
      {laini && (
        <li className={styles.item}>
          <MessageCircleQuestion size={20} strokeWidth={1.75} aria-hidden className={styles.icon} />
          <button type="button" className={styles.link} onClick={() => openAssistant()}>
            Спросить Лайни
          </button>
        </li>
      )}
    </ul>
  )
}
