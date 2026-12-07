import type { CourseCard } from '@/lib/catalog'
import { CourseCartAction } from '../CourseCartAction/CourseCartAction'
import styles from './CourseMobileBar.module.css'

/**
 * Полоса записи, закреплённая внизу экрана на телефоне и планшете (до 960 px): ближайший старт
 * и кнопка курса («В корзину», «В резерв», «Заявка»). Цены нет — она в «Условиях обучения» по
 * кнопке «Узнать цену» и в корзине. Липкая внутри страницы курса — до подвала.
 */
export function CourseMobileBar({ card }: { card: CourseCard }) {
  return (
    <div className={styles.bar}>
      <div className={styles.when}>
        {card.next ? (
          <>
            <span className={styles.label}>
              {card.action === 'reserve' ? 'Старт · резерв без оплаты' : 'Ближайший старт'}
            </span>
            <span className={styles.period}>{card.next.period}</span>
          </>
        ) : (
          <span className={styles.label}>Даты под вашу группу</span>
        )}
      </div>
      <CourseCartAction card={card} size="sm" />
    </div>
  )
}
