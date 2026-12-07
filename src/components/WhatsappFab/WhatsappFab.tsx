'use client'

import { usePathname } from 'next/navigation'
import { WhatsappIcon } from '../icons/icons'
import styles from './WhatsappFab.module.css'

/**
 * Страница курса (/courses/<адрес>) и корзина (/cart): там внизу своя полоса с кнопкой, круг её
 * закрывал бы; WhatsApp на этих страницах есть в самом содержимом.
 */
const OWN_BAR = /^\/(?:courses\/[^/]+|cart)\/?$/

/**
 * Круглая кнопка WhatsApp в правом нижнем углу на телефоне и планшете (уже 960 px), на всех
 * страницах, кроме страницы курса и корзины. Клиентский только ради адреса страницы.
 */
export function WhatsappFab({ href }: { href: string }) {
  const pathname = usePathname()
  if (OWN_BAR.test(pathname)) return null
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
