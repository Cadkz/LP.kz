import { ArrowUpRight } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { closedTitle } from '@/domain/closedGroup.mjs'
import { astanaToday, dayText } from '@/domain/courseSchedule.mjs'
import { durationShort } from '@/domain/duration.mjs'
import { trainerName } from '@/domain/trainerName.mjs'
import { type CourseCard as Card, FORMAT_SHORT, LEVEL_LABELS } from '@/lib/catalog'
import { formatKzt } from '@/lib/format'
import { StateBadge } from '../StateBadge/StateBadge'
import styles from './CourseCard.module.css'

/** Больше имён в карточку не помещается. */
const TRAINERS_MAX = 2

/**
 * «Тренер: Вилен Габидулин» — по нему различают похожие курсы (аудит 25.12.2026, № 7). У курса с датой —
 * тренер ближайшей группы, без даты — кто ведёт курс.
 */
function trainersText({ next, trainers }: Card) {
  const names = (next ? [next.trainer?.title ?? next.teacherName] : trainers).flatMap((name) =>
    name ? [trainerName(name)] : [],
  )
  if (!names.length) return null
  const rest = names.length - TRAINERS_MAX
  const list = names.slice(0, TRAINERS_MAX).join(', ')
  return `${names.length > 1 ? 'Тренеры' : 'Тренер'}: ${list}${rest > 0 ? ` и ещё ${rest}` : ''}`
}

/**
 * Продуктовая карточка курса (арт-дирекшн 08.12.2026): вся карточка — ссылка. На обложке — слева
 * часы (29.12.2026: отдельная строка удлиняла карточку), справа статус набора; ниже надзаголовок «REVIT · С НУЛЯ», короткое название (до трёх строк),
 * результат курса (до двух строк) и нижняя зона на одном месте у всех карточек: тренер,
 * ближайший старт с форматом этой группы и годом, если он не текущий (аудит 25.12.2026), цена за слушателя (решение 15.12; без дат — нет) и стрелка. Наведение — красная граница, обложка
 * чуть крупнее, стрелка на красном фоне. У похожих курсов вместо результата — «Чем отличается»: результаты у
 * них почти одинаковые (аудит 28.12.2026, № 17); эта строка есть и на телефоне.
 */
export function CourseCard({
  course,
  variant = 'grid',
}: {
  course: Card
  /**
   * На телефоне (до 640 px): grid — обычная карточка; row — строка каталога (миниатюра 80 × 80,
   * название, часы, старт, без описания); strip — карточка ленты (низкая обложка, без описания).
   * От 640 px все одинаковые.
   */
  variant?: 'grid' | 'row' | 'strip'
}) {
  const overline = [course.program, course.level ? LEVEL_LABELS[course.level] : null].filter(
    Boolean,
  )
  const hours = durationShort(course.duration)
  const trainer = trainersText(course)
  const { next } = course
  return (
    <li
      className={variant === 'grid' ? styles.item : `${styles.item} ${styles[variant]}`}
      data-reveal=""
    >
      <Link href={`/courses/${course.slug}`} className={styles.card}>
        <div className={styles.cover}>
          <Image
            src={course.image}
            alt=""
            fill
            quality={90}
            // Картинка курса — полоса 5 : 2, обложка карточки 2 : 1: края обрезаются, поэтому
            // картинку берём в 1,25 раза шире карточки (11.12.2026: иначе браузер растягивал мелкую).
            sizes={`(min-width: 1200px) 520px, (min-width: 960px) 43vw, (min-width: 640px) 58vw, ${
              variant === 'row' ? '200px' : variant === 'strip' ? '350px' : '115vw'
            }`}
          />
          {hours && <span className={styles.hours}>{hours}</span>}
          {next && (
            <span className={styles.state}>
              <StateBadge state={next.state} />
            </span>
          )}
        </div>
        <div className={styles.body}>
          {overline.length > 0 && <p className={styles.overline}>{overline.join(' · ')}</p>}
          <h3 className={styles.title} title={course.title}>
            {course.shortTitle}
          </h3>
          {course.difference ? (
            <p className={styles.difference}>
              <span className={styles.differenceLabel}>Чем отличается:</span> {course.difference}
            </p>
          ) : (
            course.summary && <p className={styles.summary}>{course.summary}</p>
          )}
          <div className={styles.foot}>
            <div className={styles.facts}>
              {trainer && <span>{trainer}</span>}
              <span className={styles.start}>
                {next
                  ? `Ближайший старт: ${dayText(next.start, astanaToday())}, ${FORMAT_SHORT[next.format].toLowerCase()}`
                  : course.recorded
                    ? 'Курс в записи'
                    : course.closed
                      ? closedTitle(course.closed)
                      : 'Даты по заявке'}
              </span>
              {next && (
                <span className={styles.rowState}>
                  <StateBadge state={next.state} short />
                </span>
              )}
              {next?.listPrice && <span className={styles.price}>{formatKzt(next.listPrice)}</span>}
            </div>
            <span className={styles.arrow} aria-hidden="true">
              <ArrowUpRight size={20} strokeWidth={1.75} />
            </span>
          </div>
        </div>
      </Link>
    </li>
  )
}
