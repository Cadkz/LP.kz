import type { ReactNode } from 'react'
import styles from './CabinetRow.module.css'

/**
 * Строка страницы кабинета (18.12.2026), как текстовые страницы сайта: название раздела и пояснение
 * слева, форма справа. Раскладка — по ширине страницы кабинета, а не экрана.
 */
export function CabinetRow({
  title,
  text,
  children,
}: {
  title: string
  text?: ReactNode
  children: ReactNode
}) {
  const id = `row-${title.replace(/\s+/g, '-').toLowerCase()}`
  return (
    <section className={styles.row} aria-labelledby={id}>
      <div className={styles.about}>
        <h2 id={id} className={styles.title}>
          {title}
        </h2>
        {text && <p className={styles.text}>{text}</p>}
      </div>
      <div className={styles.field}>{children}</div>
    </section>
  )
}

/** Обёртка строк: задаёт ширину, по которой они раскладываются. */
export function CabinetRows({ children }: { children: ReactNode }) {
  return <div className={styles.rows}>{children}</div>
}
