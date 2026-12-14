'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { isActiveHref, MAIN_NAV } from '@/domain/siteNav.mjs'
import styles from './NavLinks.module.css'

/**
 * Разделы сайта. Клиентский только ради подсветки текущего раздела.
 * inline — строка в шапке (от 960 px), stack — столбик в меню телефона.
 */
export function NavLinks({ layout = 'inline' }: { layout?: 'inline' | 'stack' }) {
  const pathname = usePathname()
  return (
    <nav aria-label="Разделы сайта" className={layout === 'inline' ? styles.inline : styles.stack}>
      {MAIN_NAV.map((item) => {
        // Пункт с параметрами («Компаниям» → /request?kind=corporate) не подсвечиваем: та же
        // страница /request бывает и вопросом, и записью.
        const active = !item.href.includes('?') && isActiveHref(item.href, pathname)
        return (
          <Link
            key={item.href}
            href={item.href}
            className={styles.link}
            aria-current={active ? 'page' : undefined}
          >
            {item.title}
          </Link>
        )
      })}
    </nav>
  )
}
