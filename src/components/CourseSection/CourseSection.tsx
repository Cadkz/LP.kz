import type { ReactNode } from 'react'
import styles from './CourseSection.module.css'

/** Блок страницы курса: заголовок h2 и содержимое (общий отступ и шрифт блоков). */
export function CourseSection({
  id,
  title,
  children,
}: {
  id: string
  title: string
  children: ReactNode
}) {
  return (
    <section className={styles.section} aria-labelledby={id}>
      <h2 id={id} className={styles.title}>
        {title}
      </h2>
      {children}
    </section>
  )
}
