import Link from 'next/link'
import { timeText } from '@/domain/courseSchedule.mjs'
import { seatsHint } from '@/domain/launchOffer.mjs'
import { FORMAT_LABELS, type LaunchItem } from '@/lib/catalog'
import { formatKzt } from '@/lib/format'
import { CourseCartAction } from '../CourseCartAction/CourseCartAction'
import { StateBadge } from '../StateBadge/StateBadge'
import styles from './LaunchList.module.css'

type Props = {
  launches: LaunchItem[]
  /** На странице курса название курса в строке не нужно. */
  showCourse?: boolean
  /** На странице тренера его имя в строке не нужно. */
  showTrainer?: boolean
  /** Сколько строк показать на телефоне (до 640 px), остальные — от 640 px. Пусто — все. */
  mobileLimit?: number
}

const DAY = new Intl.DateTimeFormat('ru', { day: 'numeric', timeZone: 'Asia/Almaty' })
const MONTH = new Intl.DateTimeFormat('ru', { month: 'short', timeZone: 'Asia/Almaty' })

/**
 * Запуски календарной лентой (арт-дирекшн 08.12.2026): строки с тонкими линиями вместо карточек;
 * слева крупное число дня старта и месяц, затем период и статус, курс, расписание и тренер,
 * цена за слушателя и спокойная белая кнопка «Записаться» / «В резерв» (решение 15.12.2026). В узком списке (телефон) число занятий и тренер скрыты — они
 * на странице курса (мобильный аудит 08.12.2026).
 */
export function LaunchList({
  launches,
  showCourse = true,
  showTrainer = true,
  mobileLimit,
}: Props) {
  return (
    <ul className={styles.list}>
      {launches.map((launch, i) => (
        <li
          key={launch.id}
          className={
            mobileLimit !== undefined && i >= mobileLimit
              ? `${styles.item} ${styles.desktopOnly}`
              : styles.item
          }
          data-reveal=""
        >
          <time className={styles.date} dateTime={launch.start.slice(0, 10)}>
            <span className={styles.day}>{DAY.format(new Date(launch.start))}</span>
            <span className={styles.month}>
              {MONTH.format(new Date(launch.start)).replace('.', '')}
            </span>
          </time>
          <div className={styles.when}>
            <span className={styles.period}>{launch.period}</span>
            <StateBadge state={launch.state} />
            {launch.state === 'sale' && seatsHint(launch.seatsLeft) && (
              <span className={styles.seats}>{seatsHint(launch.seatsLeft)}</span>
            )}
          </div>
          <div className={styles.info}>
            {showCourse && launch.course && (
              <Link
                href={`/courses/${launch.course.slug}`}
                className={styles.course}
                title={launch.course.title}
              >
                {launch.course.shortTitle}
              </Link>
            )}
            <ul className={styles.details}>
              <li>{FORMAT_LABELS[launch.format]}</li>
              {launch.time && <li>{timeText(launch.time)}</li>}
              {launch.days && <li className={styles.wide}>занятий: {launch.days}</li>}
              {!showTrainer ? null : launch.trainer ? (
                <li className={styles.wide}>
                  Тренер:{' '}
                  <Link href={`/trainers/${launch.trainer.slug}`} className={styles.trainer}>
                    {launch.trainer.title}
                  </Link>
                </li>
              ) : (
                launch.teacherName && <li className={styles.wide}>Тренер: {launch.teacherName}</li>
              )}
            </ul>
          </div>
          <div className={styles.side}>
            {launch.listPrice && (
              <span className={styles.price}>{formatKzt(launch.listPrice)}</span>
            )}
            {launch.course && (launch.state === 'sale' || launch.state === 'reserve') && (
              <CourseCartAction
                action={launch.state}
                course={launch.course.slug}
                launch={launch.id}
                size="sm"
                variant="outline"
              />
            )}
          </div>
        </li>
      ))}
    </ul>
  )
}
