import { X } from 'lucide-react'
import Link from 'next/link'
import { seatsHint } from '@/domain/launchOffer.mjs'
import { trainerName } from '@/domain/trainerName.mjs'
import { FORMAT_LABELS, type LaunchItem } from '@/lib/catalog'
import { formatKzt } from '@/lib/format'
import { CourseCartAction } from '../CourseCartAction/CourseCartAction'
import { LaunchDate, launchLength } from '../LaunchDate/LaunchDate'
import { StateBadge } from '../StateBadge/StateBadge'
import styles from './CalendarGroup.module.css'

/**
 * Группа в дне календаря (аудит 25.12.2026, № 22): время и название курса; нажатие открывает карточку с
 * датами, тренером, ценой и записью — из календаря не нужно уходить. Окно — средствами браузера
 * (popover), без своих скриптов: Escape и нажатие мимо закрывают его, фокус возвращается на курс.
 */
export function CalendarGroup({ launch }: { launch: LaunchItem }) {
  const { course, state } = launch
  const id = `day-group-${launch.id}`
  const title = course?.shortTitle ?? 'Курс'
  const trainer = launch.trainer?.title ?? launch.teacherName
  const seats = state === 'sale' ? seatsHint(launch.seatsLeft) : null
  const facts = [
    [launch.weekdays, launch.time].filter(Boolean).join(' '),
    FORMAT_LABELS[launch.format],
    launchLength(launch),
    trainer ? `Тренер: ${trainerName(trainer)}` : null,
  ].filter(Boolean)
  return (
    <>
      <button
        type="button"
        popoverTarget={id}
        className={styles.open}
        title={[launch.time, course?.title].filter(Boolean).join(' · ')}
      >
        <span className={styles.brief}>
          {launch.time && (
            <span className={styles.time}>{launch.time.split(/[–—-]/)[0]?.trim()} </span>
          )}
          {title}
        </span>
      </button>
      <div
        id={id}
        popover="auto"
        role="dialog"
        aria-labelledby={`${id}-title`}
        className={styles.card}
      >
        <div className={styles.head}>
          <LaunchDate start={launch.start} />
          <p id={`${id}-title`} className={styles.title}>
            {title}
          </p>
          <button
            type="button"
            popoverTarget={id}
            popoverTargetAction="hide"
            className={styles.close}
            aria-label="Закрыть"
          >
            <X size={20} strokeWidth={1.75} aria-hidden />
          </button>
        </div>
        <ul className={styles.facts}>
          {facts.map((fact) => (
            <li key={fact}>{fact}</li>
          ))}
        </ul>
        {launch.listPrice && (
          <p className={styles.price}>
            {formatKzt(launch.listPrice)} {seats && <span className={styles.seats}>{seats}</span>}
          </p>
        )}
        <div className={styles.actions}>
          {(state === 'sale' || state === 'reserve') && course ? (
            <CourseCartAction action={state} course={course.slug} launch={launch.id} block />
          ) : (
            <StateBadge state={state} />
          )}
          {course && (
            <Link href={`/courses/${course.slug}`} className={styles.more}>
              Программа курса
            </Link>
          )}
        </div>
      </div>
    </>
  )
}
