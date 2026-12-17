'use client'

import { ChevronDown, LayoutDashboard } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { AdminLink, AdminSection } from '@/lib/adminMenu'
import styles from './AdminMenu.module.css'
import { ADMIN_ICONS } from './adminIcons'

/** Меню слева: рабочий стол, частые разделы со значками, редкие — в раскрывающихся группах. */
export function AdminMenu({ main, more }: { main: AdminSection[]; more: AdminSection[] }) {
  const path = usePathname()
  const active = (href: string) => path === href || path.startsWith(`${href}/`)
  const item = (link: AdminLink) => {
    const Icon = link.icon ? ADMIN_ICONS[link.icon] : null
    return (
      <li key={link.href}>
        <Link
          href={link.href}
          className={styles.link}
          aria-current={active(link.href) ? 'page' : undefined}
        >
          {Icon && <Icon size={16} strokeWidth={1.75} aria-hidden="true" />}
          {link.label}
        </Link>
      </li>
    )
  }
  return (
    <div className={styles.menu}>
      <Link
        href="/admin"
        className={styles.link}
        aria-current={path === '/admin' ? 'page' : undefined}
      >
        <LayoutDashboard size={16} strokeWidth={1.75} aria-hidden="true" />
        Рабочий стол
      </Link>
      {main.map((section) => (
        <div key={section.title}>
          <p className={styles.title}>{section.title}</p>
          <ul className={styles.list}>{section.links.map(item)}</ul>
        </div>
      ))}
      {more.length > 0 && (
        <div className={styles.more}>
          {more.map((section) => (
            <details
              key={section.title}
              className={styles.group}
              open={section.links.some((link) => active(link.href))}
            >
              <summary className={styles.summary}>
                {section.title}
                <ChevronDown size={16} strokeWidth={1.75} aria-hidden="true" />
              </summary>
              <ul className={styles.list}>{section.links.map(item)}</ul>
            </details>
          ))}
        </div>
      )}
    </div>
  )
}
