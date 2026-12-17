import Image from 'next/image'
import Link from 'next/link'
import { plural } from '@/domain/homeStats.mjs'
import { seatsHint } from '@/domain/launchOffer.mjs'
import { FORMAT_LABELS, type LaunchItem } from '@/lib/catalog'
import { formatKzt } from '@/lib/format'
import type { Photo } from '@/lib/trainers'
import { CourseCartAction } from '../CourseCartAction/CourseCartAction'
import { StateBadge } from '../StateBadge/StateBadge'
import styles from './ScheduleGroups.module.css'

type Props = {
  launches: LaunchItem[]
  photos: Map<string, Photo>
  /** Резерв — строки ниже и без фото: главное на странице — группы, куда можно записаться. */
  compact?: boolean
}

const DAY = new Intl.DateTimeFormat('ru', { day: 'numeric', timeZone: 'Asia/Almaty' })
const WEEKDAY = new Intl.DateTimeFormat('ru', { weekday: 'short', timeZone: 'Asia/Almaty' })

/** «11–26 января 2027» → «11–26 января»: год уже стоит в названии месяца. */
const withoutYear = (period: string) =>
  (period.match(/20\d\d/g) ?? []).length === 1 ? period.replace(/\s20\d\d$/, '') : period

function Trainer({ launch, photo }: { launch: LaunchItem; photo: Photo | null }) {
  const name = launch.trainer?.title ?? launch.teacherName
  if (!name) return null
  return (
    <p className={styles.trainer}>
      {photo && (
        <span className={styles.photo}>
          <Image src={photo.url} alt="" fill sizes="64px" />
        </span>
      )}
      {launch.trainer ? (
        <Link href={`/trainers/${launch.trainer.slug}`} className={styles.name}>
          {name}
        </Link>
      ) : (
        name
      )}
    </p>
  )
}

/**
 * Группы расписания строками (18.12.2026): число и день недели старта (месяц — в заголовке), курс, когда и как занимаемся, тренер с фото, цена и
 * запись. Время — по Астане (сказано в начале страницы), поэтому в строках не повторяется. Метка —
 * только когда записаться нельзя: «Мест нет», «Группа уже занимается».
 */
export function ScheduleGroups({ launches, photos, compact = false }: Props) {
  return (
    <ul className={compact ? `${styles.list} ${styles.compact}` : styles.list}>
      {launches.map((launch) => {
        const open = launch.state === 'sale' || launch.state === 'reserve'
        const seats = launch.state === 'sale' ? seatsHint(launch.seatsLeft) : null
        const start = new Date(launch.start)
        return (
          <li key={launch.id} id={`g-${launch.id}`} className={styles.item} data-reveal="">
            <time className={styles.date} dateTime={launch.start}>
              <span className={styles.day}>{DAY.format(start)}</span>
              <span className={styles.weekday}>{WEEKDAY.format(start)}</span>
            </time>
            <div className={styles.info}>
              {launch.course && (
                <Link
                  href={`/courses/${launch.course.slug}`}
                  className={styles.course}
                  title={launch.course.title}
                >
                  {launch.course.shortTitle}
                </Link>
              )}
              <div className={styles.meta}>
                <ul className={styles.facts}>
                  <li>{withoutYear(launch.period)}</li>
                  {launch.time && <li>{launch.time}</li>}
                  {launch.days && (
                    <li>
                      {launch.days} {plural(launch.days, 'занятие', 'занятия', 'занятий')}
                    </li>
                  )}
                  <li className={launch.format === 'offline' ? styles.offline : undefined}>
                    {FORMAT_LABELS[launch.format]}
                  </li>
                </ul>
                {!compact && (
                  <Trainer
                    launch={launch}
                    photo={(launch.trainer && photos.get(launch.trainer.slug)) ?? null}
                  />
                )}
              </div>
            </div>
            <div className={styles.side}>
              <div className={styles.offer}>
                {launch.listPrice && (
                  <span className={styles.price}>{formatKzt(launch.listPrice)}</span>
                )}
                {seats && <span className={styles.seats}>{seats}</span>}
              </div>
              {open && launch.course ? (
                <CourseCartAction
                  action={launch.state === 'sale' ? 'sale' : 'reserve'}
                  course={launch.course.slug}
                  launch={launch.id}
                  size="sm"
                  variant="outline"
                />
              ) : (
                <StateBadge state={launch.state} />
              )}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
