'use client'

import { ChevronDown } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import styles from './CourseNav.module.css'

export type CourseNavItem = { id: string; label: string }

/** Какой раздел сейчас под шапкой: последний, чей верх уже поднялся выше верхней трети экрана. */
function currentId(items: CourseNavItem[]) {
  const line = window.innerHeight / 3
  let current: string | null = null
  for (const item of items) {
    const top = document.getElementById(item.id)?.getBoundingClientRect().top
    if (top !== undefined && top <= line) current = item.id
  }
  return current
}

/**
 * Оглавление страницы курса (аудит 15.12.2026): от 960 px — строка ссылок под первым экраном,
 * при прокрутке закрепляется под шапкой и подсвечивает раздел, который сейчас читают; на телефоне
 * и планшете — раскрывающийся список «На этой странице». Без JavaScript — обычные ссылки.
 */
export function CourseNav({ items }: { items: CourseNavItem[] }) {
  const slot = useRef<HTMLDivElement>(null)
  const menu = useRef<HTMLDetailsElement>(null)
  const [pinned, setPinned] = useState(false)
  const [active, setActive] = useState<string | null>(null)

  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      const top = slot.current?.getBoundingClientRect().top ?? 0
      const header = document.querySelector('header')?.getBoundingClientRect().bottom ?? 0
      setPinned(top < Math.max(0, header))
      setActive(currentId(items))
    }
    const onScroll = () => {
      frame ||= requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      cancelAnimationFrame(frame)
    }
  }, [items])

  const links = items.map((item) => (
    <li key={item.id}>
      <a
        href={`#${item.id}`}
        className={styles.link}
        aria-current={active === item.id ? 'true' : undefined}
        onClick={() => menu.current?.removeAttribute('open')}
      >
        {item.label}
      </a>
    </li>
  ))
  return (
    <div ref={slot} className={styles.slot}>
      <details ref={menu} className={styles.menu}>
        <summary className={styles.summary}>
          На этой странице
          <ChevronDown size={20} strokeWidth={1.75} aria-hidden className={styles.chevron} />
        </summary>
        <ul className={styles.menuList}>{links}</ul>
      </details>
      <nav className={styles.bar} data-pinned={pinned} aria-label="Разделы страницы курса">
        <ul className={styles.list}>{links}</ul>
      </nav>
    </div>
  )
}
