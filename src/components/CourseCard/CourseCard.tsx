import { ArrowUpRight } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { titleBesideLabels } from '@/domain/courseTitle.mjs'
import { type CourseCard as Card, type Format, LEVEL_LABELS } from '@/lib/catalog'
import { formatKzt } from '@/lib/format'
import { StateBadge } from '../StateBadge/StateBadge'
import styles from './CourseCard.module.css'

/** Формат одним словом для строки мета: «Онлайн», «Очно», «Очно и онлайн». */
function formatText(formats: Format[]) {
  if (formats.includes('offline') && formats.includes('online')) return 'Очно и онлайн'
  if (formats.includes('offline')) return 'Очно'
  if (formats.includes('online')) return 'Онлайн'
  return null
}

/** Часы коротко, чтобы мета влезла в строку и на телефоне: «40 ак. часов» → «40 ак. ч». */
function hoursText(duration: string | null) {
  return duration?.replace(/(академических|ак\.?)\s*час(?:ов|а)?\.?/i, 'ак. ч') ?? null
}

const START = new Intl.DateTimeFormat('ru', {
  day: 'numeric',
  month: 'long',
  timeZone: 'Asia/Almaty',
})

/**
 * Продуктовая карточка курса (арт-дирекшн 08.12.2026): вся карточка — ссылка. На обложке —
 * статус набора; ниже надзаголовок «REVIT · С НУЛЯ», короткое название (до трёх строк),
 * результат курса (до двух строк) и нижняя зона на одном месте у всех карточек: часы · формат,
 * ближайший старт, цена за слушателя (решение 15.12; без дат — нет) и стрелка. Наведение — красная граница, обложка
 * чуть крупнее, стрелка на красном фоне.
 */
export function CourseCard({
  course,
  variant = 'grid',
}: {
  course: Card
  /**
   * На телефоне (до 640 px): grid — обычная карточка; row — строка каталога (миниатюра 80 × 80,
   * название, часы, старт, без описания); strip — карточка ленты (низкая обложка, без описания).
   * От 640 px все одинаковые.
   */
  variant?: 'grid' | 'row' | 'strip'
}) {
  const overline = [course.program, course.level ? LEVEL_LABELS[course.level] : null].filter(
    Boolean,
  )
  const meta = [hoursText(course.duration), formatText(course.formats)].filter(Boolean)
  return (
    <li
      className={variant === 'grid' ? styles.item : `${styles.item} ${styles[variant]}`}
      data-reveal=""
    >
      <Link href={`/courses/${course.slug}`} className={styles.card}>
        <div className={styles.cover}>
          <Image
            src={course.image}
            alt=""
            fill
            quality={90}
            // Картинка курса — полоса 5 : 2, обложка карточки 2 : 1: края обрезаются, поэтому
            // картинку берём в 1,25 раза шире карточки (11.12.2026: иначе браузер растягивал мелкую).
            sizes={`(min-width: 1200px) 520px, (min-width: 960px) 43vw, (min-width: 640px) 58vw, ${
              variant === 'row' ? '200px' : variant === 'strip' ? '350px' : '115vw'
            }`}
          />
          {course.next && (
            <span className={styles.state}>
              <StateBadge state={course.next.state} />
            </span>
          )}
        </div>
        <div className={styles.body}>
          {overline.length > 0 && <p className={styles.overline}>{overline.join(' · ')}</p>}
          <h3 className={styles.title} title={course.title}>
            {titleBesideLabels(course.shortTitle, course)}
          </h3>
          {course.summary && <p className={styles.summary}>{course.summary}</p>}
          <div className={styles.foot}>
            <div className={styles.facts}>
              {meta.length > 0 && <span>{meta.join(' · ')}</span>}
              <span className={styles.start}>
                {course.next
                  ? `Ближайший старт: ${START.format(new Date(course.next.start))}`
                  : 'Даты по заявке'}
              </span>
              {course.next?.listPrice && (
                <span className={styles.price}>{formatKzt(course.next.listPrice)}</span>
              )}
            </div>
            <span className={styles.arrow} aria-hidden="true">
              <ArrowUpRight size={20} strokeWidth={1.75} />
            </span>
          </div>
        </div>
      </Link>
    </li>
  )
}
