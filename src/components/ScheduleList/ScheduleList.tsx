import { monthTitle } from '@/domain/calendar.mjs'
import { plural } from '@/domain/homeStats.mjs'
import type { LaunchItem } from '@/lib/catalog'
import type { Photo } from '@/lib/trainers'
import { ButtonLink } from '../Button/Button'
import { ScheduleGroups } from '../ScheduleGroups/ScheduleGroups'
import styles from './ScheduleList.module.css'

type Part = { key: 'open' | 'reserve'; count: number; months: [string, LaunchItem[]][] }

type Props = {
  parts: Part[]
  photos: Map<string, Photo>
  /** Телефон без выбранного месяца: виден только этот месяц, остальные — кнопкой. */
  phoneMonth: string | null
  /** Сколько групп в остальных месяцах и адрес, где видны все. */
  rest: number
  allHref: string
}

const PARTS = {
  open: { title: 'Запись открыта', note: null },
  reserve: {
    title: 'Запись в резерв',
    note: 'До старта больше трёх месяцев. Оставьте контакты без оплаты — сообщим, когда откроется запись.',
  },
} as const

/**
 * Расписание списком (18.12.2026): сначала группы, куда можно записаться, ниже — резерв строками
 * поменьше. Месяц слева остаётся на виду, группы справа. На телефоне без выбора месяца — ближайший
 * месяц и «Показать все месяцы» (мобильный аудит 08.12.2026).
 */
export function ScheduleList({ parts, photos, phoneMonth, rest, allHref }: Props) {
  const later = (key: string) => phoneMonth !== null && key !== phoneMonth
  return (
    <div className={styles.parts}>
      {parts.map(({ key, count, months }) => {
        const { title, note } = PARTS[key]
        const hidden = months.every(([month]) => later(month))
        return (
          <section
            key={key}
            className={hidden ? `${styles.part} ${styles.later}` : styles.part}
            aria-labelledby={`part-${key}`}
          >
            <header className={styles.head}>
              <h2 id={`part-${key}`} className={styles.title}>
                {title}
              </h2>
              <p className={styles.count}>
                {count} {plural(count, 'группа', 'группы', 'групп')}
              </p>
            </header>
            {note && <p className={styles.note}>{note}</p>}
            {months.map(([month, launches]) => (
              <div
                key={month}
                className={later(month) ? `${styles.month} ${styles.later}` : styles.month}
              >
                <h3 className={styles.name}>{monthTitle(month)}</h3>
                <ScheduleGroups launches={launches} photos={photos} compact={key === 'reserve'} />
              </div>
            ))}
          </section>
        )
      })}
      {phoneMonth !== null && rest > 0 && (
        <div className={styles.more}>
          <ButtonLink href={allHref} variant="outline" block>
            Показать все месяцы: ещё {rest} {plural(rest, 'группа', 'группы', 'групп')}
          </ButtonLink>
        </div>
      )}
    </div>
  )
}
