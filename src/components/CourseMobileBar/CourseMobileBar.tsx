'use client'

import { useEffect, useState } from 'react'
import { closedTitle } from '@/domain/closedGroup.mjs'
import type { CourseCard } from '@/lib/catalog'
import { formatKzt } from '@/lib/format'
import { AddToCart } from '../AddToCart/AddToCart'
import { CourseCartAction } from '../CourseCartAction/CourseCartAction'
import { useCourseGroup } from '../CourseGroups/CourseGroups'
import { WhatsappIcon } from '../icons/icons'
import styles from './CourseMobileBar.module.css'

/**
 * Полоса записи, закреплённая внизу экрана на телефоне и планшете (до 960 px): запись открыта —
 * цена, «или N ₸/мес. Kaspi» (аудит навигации 14.12) и «Записаться», иначе ближайший старт и кнопка («В резерв», «Заявка»);
 * WhatsApp с готовым текстом (мобильный аудит 08.12.2026). Липкая внутри страницы курса — до подвала.
 * Показывает выбранную группу; пока на экране сама карточка записи — спрятана (аудит 15.12.2026).
 */
export function CourseMobileBar({
  card,
  whatsapp,
  priceFrom,
}: {
  card: CourseCard
  whatsapp: string | null
  /** Дат нет — цена группы по той же программе, «от …». */
  priceFrom: number | null
}) {
  const { group } = useCourseGroup()
  const offer = group?.offer ?? null
  // Кнопка карточки записи в экране — полоса прячется, чтобы не было двух одинаковых кнопок.
  const [hidden, setHidden] = useState(false)
  const shown = group?.id ?? 'none'
  useEffect(() => {
    // Выбрали другую группу — блок с кнопкой мог смениться, следим за новым.
    const button = document.querySelector('[data-buy]')
    if (!button || !shown || !('IntersectionObserver' in window)) return
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) setHidden(entry.isIntersecting)
    })
    observer.observe(button)
    return () => observer.disconnect()
  }, [shown])
  return (
    <div className={styles.bar} data-bottom-bar data-hidden={hidden} inert={hidden}>
      <div className={styles.when}>
        {offer ? (
          <>
            <span className={styles.label}>{group?.period}</span>
            <span className={styles.price}>{formatKzt(offer.price)}</span>
            {offer.monthly && (
              <span className={styles.monthly}>или {formatKzt(offer.monthly)}/мес. Kaspi</span>
            )}
          </>
        ) : group ? (
          <>
            <span className={styles.label}>
              {group.state === 'reserve' ? 'Старт · резерв без оплаты' : 'Ближайший старт'}
            </span>
            <span className={styles.period}>{group.period}</span>
          </>
        ) : (
          <>
            <span className={styles.label}>
              {card.recorded
                ? 'Курс в записи'
                : card.closed
                  ? closedTitle(card.closed)
                  : 'Даты по заявке'}
            </span>
            {priceFrom && <span className={styles.price}>от {formatKzt(priceFrom)}</span>}
          </>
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
            checkout="Оформить"
          />
        ) : (
          <CourseCartAction
            course={card.slug}
            action={group ? (group.state === 'reserve' ? 'reserve' : 'sale') : 'corporate'}
            launch={group?.id ?? null}
            recorded={card.recorded && !group}
            size="sm"
            checkout="Оформить"
          />
        )}
      </div>
    </div>
  )
}
