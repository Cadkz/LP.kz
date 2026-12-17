'use client'

import { usePathname } from 'next/navigation'
import { WhatsappIcon } from '../icons/icons'
import styles from './WhatsappFab.module.css'

/**
 * Страница курса (/courses/<адрес>) и корзина (/cart): там внизу своя полоса с кнопкой, круг её
 * закрывал бы; WhatsApp на этих страницах есть в самом содержимом. Расписание (/schedule): круг
 * ложился на «Записаться» в строках (владелец, 15.12.2026); WhatsApp там — в шапке. Личный кабинет
 * (/cabinet) — по той же причине: круг ложился на кнопки уроков.
 */
const HIDDEN = /^\/(?:courses\/[^/]+|cart|schedule|cabinet(?:\/.*)?)\/?$/

/**
 * Круглая кнопка WhatsApp в правом нижнем углу на телефоне и планшете (уже 960 px), на всех
 * страницах, кроме страницы курса, корзины, расписания и личного кабинета. Клиентский только ради адреса страницы.
 */
export function WhatsappFab({ href }: { href: string }) {
  const pathname = usePathname()
  if (HIDDEN.test(pathname)) return null
  return (
    <aside aria-label="Быстрая связь">
      <a
        href={href}
        className={styles.fab}
        target="_blank"
        rel="noreferrer"
        aria-label="Написать в WhatsApp"
      >
        <WhatsappIcon size={24} />
      </a>
    </aside>
  )
}
