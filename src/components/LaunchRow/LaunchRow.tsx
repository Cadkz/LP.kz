import Image from 'next/image'
import Link from 'next/link'
import { dayText } from '@/domain/courseSchedule.mjs'
import { plural } from '@/domain/homeStats.mjs'
import { seatsHint } from '@/domain/launchOffer.mjs'
import type { LaunchItem } from '@/lib/catalog'
import { formatKzt } from '@/lib/format'
import type { Photo } from '@/lib/trainers'
import { CourseCartAction } from '../CourseCartAction/CourseCartAction'
import { StateBadge } from '../StateBadge/StateBadge'
import styles from './LaunchRow.module.css'

type Trainer = { name: string; slug: string | null; photo: Photo | null }

const DAY = new Intl.DateTimeFormat('ru', { day: 'numeric', timeZone: 'Asia/Almaty' })
const MONTH = new Intl.DateTimeFormat('ru', { month: 'short', timeZone: 'Asia/Almaty' })
const WEEKDAY = new Intl.DateTimeFormat('ru', { weekday: 'short', timeZone: 'Asia/Almaty' })

/** «12 занятий до 28 января»: день старта уже на листке календаря, повторять его незачем. */
function courseLength({ days, start, end }: LaunchItem) {
  const count = days ? `${days} ${plural(days, 'занятие', 'занятия', 'занятий')}` : null
  const until = end && end !== start ? `до ${dayText(end.slice(0, 10))}` : null
  return [count, until].filter(Boolean).join(' ') || null
}

function TrainerCell({ name, slug, photo }: Trainer) {
  return (
    <p className={styles.trainer}>
      {photo && (
        <span className={styles.photo}>
          <Image src={photo.url} alt="" fill sizes="64px" />
        </span>
      )}
      {slug ? (
        <Link href={`/trainers/${slug}`} className={styles.name}>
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
  const start = new Date(launch.start)
  const length = courseLength(launch)
  return (
    <li
      id={`g-${launch.id}`}
      className={className ? `${styles.row} ${className}` : styles.row}
      data-reveal=""
    >
      <time className={styles.date} dateTime={launch.start.slice(0, 10)}>
        <span className={styles.day}>{DAY.format(start)}</span>
        <span className={styles.month}>
          {MONTH.format(start).replace('.', '')}, {WEEKDAY.format(start)}
        </span>
      </time>
      <div className={styles.info}>
        {course && (
          <Link href={`/courses/${course.slug}`} className={styles.course} title={course.title}>
            {course.shortTitle}
          </Link>
        )}
        <p className={styles.facts}>
          {launch.time && <span className={styles.time}>{launch.time}</span>}
          {launch.format === 'offline' ? (
            <span className={styles.offline}>Очно в Астане</span>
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
