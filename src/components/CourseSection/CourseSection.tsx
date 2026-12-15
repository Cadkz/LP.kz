import type { ReactNode } from 'react'
import styles from './CourseSection.module.css'

/**
 * Блок страницы курса: заголовок h2 и содержимое (общий отступ и шрифт блоков). id — у самого
 * блока: на него ведёт оглавление, отступ под закреплённую шапку уже учтён.
 */
export function CourseSection({
  id,
  title,
  action,
  split = false,
  children,
}: {
  id: string
  title: string
  /** Справа от заголовка: ссылка «Все отзывы», «Скачать PDF». */
  action?: ReactNode
  /** От 960 px заголовок слева, содержимое справа — для широких блоков с текстом (вопросы). */
  split?: boolean
  children: ReactNode
}) {
  return (
    <section
      id={id}
      className={split ? `${styles.section} ${styles.split}` : styles.section}
      aria-labelledby={`${id}-title`}
    >
      <div className={styles.head}>
        <h2 id={`${id}-title`} className={styles.title}>
          {title}
        </h2>
        {action}
      </div>
      {split ? <div className={styles.body}>{children}</div> : children}
    </section>
  )
}
