'use client'

import { usePathname } from 'next/navigation'
import { WhatsappIcon } from '../icons/icons'
import styles from './WhatsappFab.module.css'

/** Страница курса: /courses/<адрес> — там внизу уже есть полоса записи с WhatsApp рядом. */
const COURSE_PAGE = /^\/courses\/[^/]+\/?$/

/**
 * Круглая кнопка WhatsApp в правом нижнем углу на телефоне и планшете (уже 960 px), на всех
 * страницах, кроме страницы курса. Клиентский только ради адреса страницы.
 */
export function WhatsappFab({ href }: { href: string }) {
  const pathname = usePathname()
  if (COURSE_PAGE.test(pathname)) return null
  return (
    <a
      href={href}
      className={styles.fab}
      target="_blank"
      rel="noreferrer"
      aria-label="Написать в WhatsApp"
    >
      <WhatsappIcon size={24} />
    </a>
  )
}
