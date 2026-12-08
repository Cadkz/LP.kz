import type { CourseCard } from '@/lib/catalog'
import { CourseCartAction } from '../CourseCartAction/CourseCartAction'
import { WhatsappIcon } from '../icons/icons'
import styles from './CourseMobileBar.module.css'

/**
 * Полоса записи, закреплённая внизу экрана на телефоне и планшете (до 960 px): ближайший старт,
 * кнопка курса («В корзину», «В резерв», «Заявка») и WhatsApp с готовым текстом (мобильный аудит
 * 08.12.2026; круглой кнопки WhatsApp на странице курса нет). Цены нет — она в «Условиях
 * обучения» по кнопке «Показать цену» и в корзине. Липкая внутри страницы курса — до подвала.
 */
export function CourseMobileBar({ card, whatsapp }: { card: CourseCard; whatsapp: string | null }) {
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
          <span className={styles.label}>Даты по заявке</span>
        )}
      </div>
      <div className={styles.actions}>
        {whatsapp && (
          <a
            href={whatsapp}
            className={styles.whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Спросить в WhatsApp"
          >
            <WhatsappIcon />
          </a>
        )}
        <CourseCartAction card={card} size="sm" />
      </div>
    </div>
  )
}
