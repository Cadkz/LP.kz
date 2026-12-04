import Image from 'next/image'
import Link from 'next/link'
import { coverSrc } from '@/domain/courseCover.mjs'
import { type CourseCard as Card, FORMAT_LABELS, LEVEL_LABELS } from '@/lib/catalog'
import { formatKzt } from '@/lib/format'
import { StateBadge } from '../StateBadge/StateBadge'
import styles from './CourseCard.module.css'

/**
 * Карточка курса в каталоге и на главной: обложка направления, метка уровня, название, коротко,
 * длительность и формат, ближайший старт со статусом, цена и «от … ₸/мес» при рассрочке Kaspi. Вся карточка — не ссылка: внутри ссылка-название.
 */
export function CourseCard({ course }: { course: Card }) {
  const href = `/courses/${course.slug}`
  return (
    <li className={styles.card}>
      <div className={styles.cover}>
        <Image
          src={coverSrc(course.cover)}
          alt=""
          fill
          quality={90}
          sizes="(min-width: 1200px) 384px, (min-width: 960px) 31vw, (min-width: 640px) 46vw, 92vw"
        />
      </div>
      <div className={styles.body}>
        {course.level && <span className={styles.level}>{LEVEL_LABELS[course.level]}</span>}
        <h3 className={styles.title}>
          <Link href={href}>{course.title}</Link>
        </h3>
        {course.summary && <p className={styles.summary}>{course.summary}</p>}
        <ul className={styles.meta}>
          {course.duration && <li>{course.duration}</li>}
          {course.formats.map((format) => (
            <li key={format}>{FORMAT_LABELS[format]}</li>
          ))}
        </ul>
        <div className={styles.foot}>
          <div className={styles.next}>
            {course.next ? (
              <>
                <span>Старт {course.next.period}</span>
                <StateBadge state={course.next.state} />
              </>
            ) : (
              <StateBadge state="corporate" />
            )}
          </div>
          {course.price && course.action !== 'corporate' && (
            <div className={styles.money}>
              <span className={styles.price}>{formatKzt(course.price)}</span>
              {course.monthly && (
                <span className={styles.monthly}>от {formatKzt(course.monthly)}/мес</span>
              )}
            </div>
          )}
        </div>
      </div>
    </li>
  )
}
