import { ChevronDown } from 'lucide-react'
import { monthTitle } from '@/domain/calendar.mjs'
import { plural } from '@/domain/homeStats.mjs'
import type { LaunchItem } from '@/lib/catalog'
import type { Photo } from '@/lib/trainers'
import { ButtonLink } from '../Button/Button'
import { LaunchList } from '../LaunchList/LaunchList'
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
  /** Есть отбор — резерв раскрыт. */
  filtered: boolean
}

const PARTS = {
  open: { title: 'Запись открыта', note: null },
  reserve: {
    title: 'Запись в резерв',
    note: 'До старта больше трёх месяцев. Оставьте контакты, платить не нужно — напишем, когда откроется запись.',
  },
} as const

function Months({
  months,
  photos,
  phoneMonth = null,
}: Pick<Part, 'months'> & { photos: Props['photos']; phoneMonth?: string | null }) {
  return months.map(([month, launches]) => (
    <div
      key={month}
      className={
        phoneMonth !== null && month !== phoneMonth
          ? `${styles.month} ${styles.later}`
          : styles.month
      }
    >
      <h3 className={styles.name}>{monthTitle(month)}</h3>
      <LaunchList launches={launches} photos={photos} />
    </div>
  ))
}

/**
 * Расписание списком (18.12.2026): сначала группы, куда можно записаться, ниже — резерв. Месяц —
 * заголовком над своими группами, строки — во всю рамку. На телефоне без выбора месяца — ближайший
 * месяц и «Показать все месяцы» (мобильный аудит 08.12.2026). Резерв — 50 групп до конца 2027 года —
 * под кнопкой без скриптов (`<details>`, аудит 25.12.2026, № 19); раскрыт, если выбран отбор или
 * открытой записи нет.
 */
export function ScheduleList({ parts, photos, phoneMonth, rest, allHref, filtered }: Props) {
  const more = phoneMonth !== null && rest > 0 && (
    <div className={styles.more}>
      <ButtonLink href={allHref} variant="outline" block>
        Показать все месяцы: ещё {rest} {plural(rest, 'группа', 'группы', 'групп')}
      </ButtonLink>
    </div>
  )
  return (
    <div className={styles.parts}>
      {parts.map(({ key, count, months }) => {
        const { title, note } = PARTS[key]
        const groups = `${count} ${plural(count, 'группа', 'группы', 'групп')}`
        return (
          <section key={key} aria-labelledby={`part-${key}`}>
            <header className={styles.head}>
              <h2 id={`part-${key}`} className={styles.title}>
                {title}
              </h2>
              <p className={styles.count}>{groups}</p>
            </header>
            {note && <p className={styles.note}>{note}</p>}
            {key === 'open' ? (
              <>
                <Months months={months} photos={photos} phoneMonth={phoneMonth} />
                {more}
              </>
            ) : (
              <details className={styles.fold} open={filtered || parts.length === 1}>
                <summary className={styles.toggle}>
                  <span className={styles.show}>
                    Показать {count} {plural(count, 'группу', 'группы', 'групп')}
                  </span>
                  <span className={styles.hide}>Свернуть</span>
                  <ChevronDown size={20} strokeWidth={1.75} aria-hidden className={styles.icon} />
                </summary>
                <Months months={months} photos={photos} />
              </details>
            )}
          </section>
        )
      })}
    </div>
  )
}
