import { Award } from 'lucide-react'
import Link from 'next/link'
import { untilText } from '@/domain/invoiceTime.mjs'
import type { CourseView } from '@/lib/cabinet/data'
import { formatKzt } from '@/lib/format'
import { ButtonLink } from '../Button/Button'
import { CabinetProgress } from '../CabinetProgress/CabinetProgress'
import { LaunchDate } from '../LaunchDate/LaunchDate'
import styles from './CabinetCourseRow.module.css'

/** Бронь: сколько осталось — или что платит другой. */
const booked = (course: CourseView) =>
  course.left
    ? `Место забронировано, осталось оплатить ${formatKzt(course.left)} ${untilText(course.leftUntil)}`
    : 'Место забронировано'

/** Что важно знать о курсе сейчас — одной строкой; ближайшее занятие крупно стоит выше списка. */
function status(course: CourseView, featured: boolean) {
  if (course.phase === 'cancelled') return 'Группа отменена. Менеджер свяжется с вами.'
  if (course.access === 'expired') return 'Доступ к урокам закончился.'
  if (course.access === 'refunded') return 'Деньги возвращены, уроки закрыты.'
  if (course.access === 'booked') return booked(course)
  if (course.survey?.state === 'open' && !course.certificate)
    return 'Заполните анкету слушателя — по ней выпишем сертификат.'
  if (course.next && !featured)
    return `${course.phase === 'soon' ? 'Первое занятие' : 'Ближайшее'}: ${course.next.day ?? ''}`
  if (course.daysUnsure && course.phase === 'running') return 'Дни занятий уточняются.'
  if (course.phase === 'past' && course.until) return `Записи уроков открыты до ${course.until}`
  return null
}

/**
 * Курс в «Моих курсах» (18.12.2026) — строкой, как группа в расписании: листок даты, название,
 * формат, сколько занятий прошло, кнопка. От 760 px ширины списка — в одну строку.
 */
export function CabinetCourseRow({ course, featured }: { course: CourseView; featured: boolean }) {
  const line = status(course, featured)
  const href = `/cabinet/courses/${course.id}`
  return (
    <li className={styles.row}>
      <span className={styles.date}>
        <LaunchDate start={course.start} />
      </span>
      <div className={styles.info}>
        <Link href={href} className={styles.course}>
          {course.title}
        </Link>
        <p className={styles.facts}>
          <span>{course.period}</span>
          {course.offline ? (
            <span className={styles.offline}>Очно в Астане</span>
          ) : (
            <span>онлайн</span>
          )}
          {course.person && <span>Слушатель: {course.person}</span>}
        </p>
        {line && (
          <p
            className={
              course.phase === 'cancelled'
                ? styles.warning
                : course.survey?.state === 'open' && !course.certificate
                  ? styles.todo
                  : styles.status
            }
          >
            {line}
          </p>
        )}
      </div>
      <div className={styles.progress}>
        {course.phase !== 'cancelled' && (
          <CabinetProgress passed={course.passed} total={course.total} unsure={course.daysUnsure} />
        )}
      </div>
      <div className={styles.actions}>
        {course.certificate && (
          <ButtonLink href={course.certificate} variant="outline" size="sm" download>
            <Award size={16} strokeWidth={1.75} aria-hidden />
            Сертификат
          </ButtonLink>
        )}
        {course.left && (
          <ButtonLink href={course.payHref} size="sm">
            Оплатить остаток
          </ButtonLink>
        )}
        <ButtonLink href={href} variant="accent" size="sm">
          Открыть курс
        </ButtonLink>
      </div>
    </li>
  )
}
