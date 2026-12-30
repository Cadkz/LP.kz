import type { ReactNode } from 'react'
import { Mascot, type MascotPose } from '../Mascot/Mascot'
import styles from './EmptyState.module.css'

/**
 * Пустое состояние списка (каталог по фильтру, расписание, новости, тренеры, даты курса):
 * бежевая плашка с пояснением и, если есть, кнопками — куда пойти дальше. Один вид на весь сайт.
 * mascot — поза Лайни справа (поиск без результатов, пустая корзина; от 640 px).
 */
export function EmptyState({
  title,
  text,
  actions,
  mascot,
  scene,
}: {
  /** Главное одной фразой, крупнее пояснения. */
  title?: string
  text: string
  actions?: ReactNode
  mascot?: MascotPose
  /** Небольшая иллюстрация рядом с Лайни (от 960 px): плашка от неё не выше. */
  scene?: ReactNode
}) {
  return (
    <div className={mascot ? `${styles.empty} ${styles.withMascot}` : styles.empty}>
      <div className={styles.body}>
        {title && <p className={styles.title}>{title}</p>}
        <p className={styles.text}>{text}</p>
        {actions && <div className={styles.actions}>{actions}</div>}
      </div>
      {scene && <div className={styles.scene}>{scene}</div>}
      {mascot && (
        <div className={styles.mascot}>
          <Mascot pose={mascot} size="sm" />
        </div>
      )}
    </div>
  )
}
