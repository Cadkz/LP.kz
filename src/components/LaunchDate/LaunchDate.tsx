import { CalendarClock, MonitorPlay } from 'lucide-react'
import { astanaToday, dayText } from '@/domain/courseSchedule.mjs'
import { plural } from '@/domain/homeStats.mjs'
import styles from './LaunchDate.module.css'

const DAY = new Intl.DateTimeFormat('ru', { day: 'numeric', timeZone: 'Asia/Almaty' })
const MONTH = new Intl.DateTimeFormat('ru', { month: 'short', timeZone: 'Asia/Almaty' })
const WEEKDAY = new Intl.DateTimeFormat('ru', { weekday: 'short', timeZone: 'Asia/Almaty' })

type Span = { days?: number | null; start: string; end?: string | null }

/** «12 занятий до 28 января 2027»: день старта уже на листке, год — если он не текущий. */
export function launchLength({ days, start, end }: Span) {
  const count = days ? `${days} ${plural(days, 'занятие', 'занятия', 'занятий')}` : null
  const until = end && end !== start ? `до ${dayText(end.slice(0, 10), astanaToday())}` : null
  return [count, until].filter(Boolean).join(' ') || null
}

/**
 * Листок календаря со стартом группы (18.12.2026): число крупно, месяц и день недели мелко. Один на
 * весь сайт — строка группы в расписании и курс в корзине. Без даты (заявка) — значок вместо числа.
 */
export function LaunchDate({
  start,
  recorded = false,
}: {
  start: string | null
  /** Курс в записи: даты не будет. */
  recorded?: boolean
}) {
  if (!start) {
    const Icon = recorded ? MonitorPlay : CalendarClock
    return (
      <span className={styles.date}>
        <Icon size={24} strokeWidth={1.75} aria-hidden="true" />
        <span className={styles.month}>{recorded ? 'в записи' : 'дата позже'}</span>
      </span>
    )
  }
  const date = new Date(start)
  return (
    <time className={styles.date} dateTime={start.slice(0, 10)}>
      <span className={styles.day}>{DAY.format(date)}</span>
      <span className={styles.month}>
        {MONTH.format(date).replace('.', '')}, {WEEKDAY.format(date)}
      </span>
    </time>
  )
}
