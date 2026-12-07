import Image from 'next/image'
import Link from 'next/link'
import { type CourseCard as Card, type Format, LEVEL_LABELS } from '@/lib/catalog'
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

/**
 * Карточка курса в каталоге и на главной (дизайн-аудит 07.12.2026): вся карточка — ссылка.
 * На обложке — метка программы (текстом, без логотипов) и статус набора; ниже уровень, короткое
 * название, описание до двух строк и одна строка мета: дата · часы · формат. Цены нет (решение 07.12).
 */
export function CourseCard({ course }: { course: Card }) {
  const meta = [
    course.next ? `Старт ${course.next.period}` : 'Даты по заявке',
    hoursText(course.duration),
    formatText(course.formats),
  ].filter(Boolean)
  return (
    <li className={styles.item} data-reveal="">
      <Link href={`/courses/${course.slug}`} className={styles.card}>
        <div className={styles.cover}>
          <Image
            src={course.image}
            alt=""
            fill
            quality={90}
            sizes="(min-width: 1200px) 384px, (min-width: 960px) 31vw, (min-width: 640px) 46vw, 92vw"
          />
          {course.program && <span className={styles.program}>{course.program}</span>}
          {course.next && (
            <span className={styles.state}>
              <StateBadge state={course.next.state} />
            </span>
          )}
        </div>
        <div className={styles.body}>
          {course.level && <span className={styles.level}>{LEVEL_LABELS[course.level]}</span>}
          <h3 className={styles.title} title={course.title}>
            {course.shortTitle}
          </h3>
          {course.summary && <p className={styles.summary}>{course.summary}</p>}
          <p className={styles.meta}>{meta.join(' · ')}</p>
        </div>
      </Link>
    </li>
  )
}
