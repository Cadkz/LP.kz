import type { ReactNode } from 'react'
import { Container } from '../Container/Container'
import styles from './Section.module.css'

/**
 * Секция страницы: заголовок h2 с действием справа (ссылка «Все …») и содержимое. Когда
 * заголовок входит в экран, он поднимается из-под невидимой маски, действие проявляется чуть
 * позже (RevealObserver, как на cad.kz).
 */
export function Section({
  title,
  action,
  children,
}: {
  title: string
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <section className={styles.section}>
      <Container>
        <div className={styles.head} data-reveal="">
          <h2 className={styles.title}>
            <span className={styles.titleLine}>{title}</span>
          </h2>
          {action && <div className={styles.action}>{action}</div>}
        </div>
        {children}
      </Container>
    </section>
  )
}
