import type { CourseCard, CourseOffer } from '@/lib/catalog'
import { formatKzt } from '@/lib/format'
import { AddToCart } from '../AddToCart/AddToCart'
import { CourseCartAction } from '../CourseCartAction/CourseCartAction'
import { WhatsappIcon } from '../icons/icons'
import styles from './CourseMobileBar.module.css'

/**
 * Полоса записи, закреплённая внизу экрана на телефоне и планшете (до 960 px): запись открыта —
 * цена, «или N ₸/мес. Kaspi» (аудит навигации 14.12) и «Записаться», иначе ближайший старт и кнопка («В резерв», «Заявка»);
 * WhatsApp с готовым текстом (мобильный аудит 08.12.2026). Липкая внутри страницы курса — до подвала.
 */
export function CourseMobileBar({
  card,
  offer,
  whatsapp,
}: {
  card: CourseCard
  offer: CourseOffer | null
  whatsapp: string | null
}) {
  return (
    <div className={styles.bar} data-bottom-bar>
      <div className={styles.when}>
        {offer ? (
          <>
            <span className={styles.label}>Стоимость курса</span>
            <span className={styles.price}>{formatKzt(offer.price)}</span>
            {offer.monthly && (
              <span className={styles.monthly}>или {formatKzt(offer.monthly)}/мес. Kaspi</span>
            )}
          </>
        ) : card.next ? (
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
        {offer ? (
          <AddToCart
            course={card.slug}
            launch={offer.launchId}
            label="Записаться"
            mode={offer.booking ? 'booking' : 'full'}
            size="sm"
          />
        ) : (
          <CourseCartAction card={card} size="sm" />
        )}
      </div>
    </div>
  )
}
