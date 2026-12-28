'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { isActiveHref, MAIN_NAV, SHORT_NAV } from '@/domain/siteNav.mjs'
import styles from './NavLinks.module.css'

/**
 * Разделы сайта. Клиентский только ради подсветки текущего раздела.
 * inline — строка в шапке (от 960 px), stack — столбик в меню телефона, short — три главных раздела в
 * закреплённой строке: видны от 960 px, пока полное меню прокручено (HeaderShell, data-nav).
 */
export function NavLinks({ layout = 'inline' }: { layout?: 'inline' | 'stack' | 'short' }) {
  const pathname = usePathname()
  return (
    <nav
      aria-label={layout === 'short' ? 'Главные разделы' : 'Разделы сайта'}
      className={layout === 'short' ? `${styles.inline} ${styles.short}` : styles[layout]}
    >
      {(layout === 'short' ? SHORT_NAV : MAIN_NAV).map((item) => {
        const active = isActiveHref(item.href, pathname)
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
