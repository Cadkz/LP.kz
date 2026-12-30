import Image from 'next/image'
import Link from 'next/link'
import { initials } from '@/domain/initials.mjs'
import { seatsHint } from '@/domain/launchOffer.mjs'
import type { LaunchItem } from '@/lib/catalog'
import { formatKzt } from '@/lib/format'
import type { Photo } from '@/lib/trainers'
import { CourseCartAction } from '../CourseCartAction/CourseCartAction'
import { LaunchDate, launchLength } from '../LaunchDate/LaunchDate'
import { StateBadge } from '../StateBadge/StateBadge'
import styles from './LaunchRow.module.css'

type Trainer = { name: string; slug: string | null; photo: Photo | null }

function TrainerCell({ name, slug, photo }: Trainer) {
  return (
    <p className={styles.trainer}>
      {photo ? (
        <span className={styles.photo}>
          <Image src={photo.url} alt="" fill sizes="64px" data-zoom={photo.zoom ?? undefined} />
        </span>
      ) : (
        <span className={`${styles.photo} ${styles.letters}`} aria-hidden>
          {initials(name)}
        </span>
      )}
      {slug ? (
        <Link href={`/trainers/${slug}`} className={`${styles.name} touch-zone`}>
          {name}
        </Link>
      ) : (
        name
      )}
    </p>
  )
}

/**
 * Одна группа (18.12.2026). Три уровня вместо десяти одинаковых: листок с датой старта и название —
 * крупно, время — обычным текстом, остальное — серым. Очная группа — с меткой: их мало. Часовой пояс
 * сказан один раз над расписанием. Записаться нельзя — вместо кнопки метка «Мест нет».
 */
export function LaunchRow({
  launch,
  trainer,
  className,
}: {
  launch: LaunchItem
  trainer: Trainer | null
  className?: string
}) {
  const { course, state } = launch
  const open = state === 'sale' || state === 'reserve'
  const seats = state === 'sale' ? seatsHint(launch.seatsLeft) : null
  const length = launchLength(launch)
  return (
    <li
      id={`g-${launch.id}`}
      className={className ? `${styles.row} ${className}` : styles.row}
      data-reveal=""
    >
      <span className={styles.date}>
        <LaunchDate start={launch.start} />
      </span>
      <div className={styles.info}>
        {course && (
          <Link
            href={`/courses/${course.slug}`}
            className={`${styles.course} touch-zone`}
            title={course.title}
          >
            {course.shortTitle}
          </Link>
        )}
        <p className={styles.facts}>
          {(launch.time || launch.weekdays) && (
            <span className={styles.time}>
              {[launch.weekdays, launch.time].filter(Boolean).join(' ')}
            </span>
          )}
          {launch.format === 'offline' ? (
            <span className={styles.offline}>Очно</span>
          ) : (
            <span>онлайн</span>
          )}
          {length && <span>{length}</span>}
        </p>
      </div>
      {trainer && <TrainerCell {...trainer} />}
      <div className={styles.offer}>
        {launch.listPrice && <span className={styles.price}>{formatKzt(launch.listPrice)}</span>}
        {seats && <span className={styles.seats}>{seats}</span>}
      </div>
      <div className={styles.action}>
        {open && course ? (
          <CourseCartAction
            action={state}
            course={course.slug}
            launch={launch.id}
            size="sm"
            variant={state === 'sale' ? 'accent' : 'outline'}
            block
          />
        ) : (
          <StateBadge state={state} />
        )}
      </div>
    </li>
  )
}
