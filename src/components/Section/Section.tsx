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
  tone,
  children,
}: {
  title: string
  action?: ReactNode
  /** sand — секция на бежевой полосе во всю ширину экрана (смена ритма, мобильный аудит 08.12.2026). */
  tone?: 'sand'
  children: ReactNode
}) {
  return (
    <section className={tone ? `${styles.section} ${styles[tone]}` : styles.section}>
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
