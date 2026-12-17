'use client'

import { CalendarDays, List } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { monthTitle } from '@/domain/calendar.mjs'
import { type ScheduleChoice, scheduleHref } from '@/domain/scheduleFilter.mjs'
import styles from './ScheduleFilter.module.css'

type Option = { value: string; count: number }

type Props = {
  value: Required<ScheduleChoice>
  programs: { slug: string; title: string; count: number }[]
  /** Сколько групп во всех программах вместе. */
  total: number
  times: Option[]
  formats: Option[]
  months: { key: string; count: number }[]
}

const TIMES: Record<string, string> = { evening: 'Вечером', day: 'Днём' }
const FORMATS: Record<string, string> = { online: 'Онлайн в Zoom', offline: 'Очно в Астане' }
const VIEWS = [
  { key: 'list', label: 'Списком', Icon: List },
  { key: 'calendar', label: 'Календарём', Icon: CalendarDays },
] as const

/**
 * Отбор расписания (18.12.2026): программы одной строкой кнопок, месяц, время и формат — списками,
 * справа вид «Списком / Календарём». Выбор применяется сразу и лежит в адресе: ссылку можно
 * отправить. Кнопки — обычные ссылки. Список, в котором выбирать не из чего, не показываем.
 */
export function ScheduleFilter({ value, programs, total, times, formats, months }: Props) {
  const router = useRouter()
  const calendar = value.view === 'calendar'
  const go = (choice: ScheduleChoice) =>
    router.push(scheduleHref({ ...value, ...choice }), { scroll: false })
  const select = (
    name: 'month' | 'time' | 'format',
    label: string,
    any: string,
    options: Option[],
    title: (value: string) => string,
  ) =>
    (options.length > 1 || value[name]) && (
      <select
        className={styles.select}
        aria-label={label}
        value={value[name] ?? ''}
        data-chosen={value[name] ? '' : undefined}
        onChange={(event) => go({ [name]: event.target.value || null })}
      >
        <option value="">{any}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {title(option.value)} ({option.count})
          </option>
        ))}
      </select>
    )
  // Выбранная — сразу после «Все программы»: на телефоне строка листается вбок (как в каталоге).
  const chips = [
    { slug: null, title: 'Все программы', count: total },
    ...programs.filter((item) => item.slug === value.program),
    ...programs.filter((item) => item.slug !== value.program),
  ]
  return (
    <div className={styles.bar}>
      {programs.length > 1 && (
        <nav aria-label="Программа" className={styles.wrap}>
          <ul className={styles.list}>
            {chips.map((chip) => (
              <li key={chip.slug ?? 'all'}>
                <Link
                  // Месяц при смене программы сбрасывается: в нём может не быть её групп.
                  href={scheduleHref({ ...value, program: chip.slug, month: null })}
                  scroll={false}
                  className={styles.chip}
                  aria-current={value.program === chip.slug ? 'page' : undefined}
                >
                  {chip.title} <span className={styles.count}>{chip.count}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
      <div className={styles.row}>
        <div className={styles.selects}>
          {!calendar &&
            select(
              'month',
              'Месяц старта',
              'Месяц',
              months.map((m) => ({ value: m.key, count: m.count })),
              monthTitle,
            )}
          {select('time', 'Время занятий', 'Время', times, (key) => TIMES[key] ?? key)}
          {select('format', 'Формат', 'Формат', formats, (key) => FORMATS[key] ?? key)}
        </div>
        <nav className={styles.views} aria-label="Вид расписания">
          {VIEWS.map(({ key, label, Icon }) => (
            <Link
              key={key}
              href={scheduleHref({ ...value, view: key, month: null })}
              scroll={false}
              className={styles.view}
              aria-current={value.view === key ? 'page' : undefined}
            >
              <Icon size={16} strokeWidth={1.75} aria-hidden />
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </div>
  )
}
