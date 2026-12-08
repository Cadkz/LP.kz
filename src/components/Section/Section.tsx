import type { ReactNode } from 'react'
import { Container } from '../Container/Container'
import styles from './Section.module.css'

/**
 * Секция страницы: необязательный индекс раздела («01 / Обучение» — арт-дирекшн 08.12.2026),
 * заголовок h2 с действием справа (ссылка «Все …») и содержимое. Когда
 * заголовок входит в экран, он поднимается из-под невидимой маски, действие проявляется чуть
 * позже (RevealObserver, как на cad.kz).
 */
export function Section({
  title,
  index,
  action,
  tone,
  children,
}: {
  title: string
  /** Индекс над заголовком КАПСОМ с красной чертой, например «01 / Обучение». */
  index?: string
  action?: ReactNode
  /** sand — секция на бежевой полосе во всю ширину экрана (смена ритма, мобильный аудит 08.12.2026). */
  tone?: 'sand'
  children: ReactNode
}) {
  return (
    <section className={tone ? `${styles.section} ${styles[tone]}` : styles.section}>
      <Container>
        <div className={styles.head} data-reveal="">
          <div className={styles.titles}>
            {index && <p className={styles.index}>{index}</p>}
            <h2 className={styles.title}>
              <span className={styles.titleLine}>{title}</span>
            </h2>
          </div>
          {action && <div className={styles.action}>{action}</div>}
        </div>
        {children}
      </Container>
    </section>
  )
}
