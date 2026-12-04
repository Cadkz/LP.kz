import type { CourseCard } from '@/lib/catalog'
import { formatKzt } from '@/lib/format'
import { CourseAction } from '../CourseAction/CourseAction'
import styles from './CourseMobileBar.module.css'

/**
 * Полоса записи, закреплённая внизу экрана на телефоне и планшете (до 960 px): цена и кнопка
 * курса. Липкая внутри страницы курса — до подвала, поэтому подвал не перекрывает. Без скриптов.
 */
export function CourseMobileBar({ card, monthly }: { card: CourseCard; monthly: number | null }) {
  const showPrice = card.price && card.action !== 'corporate'
  return (
    <div className={styles.bar}>
      <div className={styles.price}>
        {showPrice && card.price ? (
          <>
            <span className={styles.sum}>{formatKzt(card.price)}</span>
            {monthly && <span className={styles.monthly}>от {formatKzt(monthly)}/мес</span>}
          </>
        ) : (
          <span className={styles.monthly}>Даты под вашу группу</span>
        )}
      </div>
      <CourseAction action={card.action} course={card.slug} launch={card.next?.id} size="sm" />
    </div>
  )
}
