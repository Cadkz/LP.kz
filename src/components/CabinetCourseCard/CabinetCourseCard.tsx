import { ArrowRight, Award, CalendarDays, MapPin, Video } from 'lucide-react'
import type { CourseView } from '@/lib/cabinet/data'
import { ButtonLink } from '../Button/Button'
import styles from './CabinetCourseCard.module.css'

/** Что важно знать о курсе сейчас — одной строкой. */
function status(course: CourseView) {
  if (course.phase === 'cancelled') return 'Группа отменена. Менеджер свяжется с вами.'
  if (course.access === 'expired') return 'Доступ к урокам закончился.'
  if (course.next)
    return `${course.phase === 'soon' ? 'Первое занятие' : 'Ближайшее занятие'}: ${[
      course.next.day,
      course.time,
    ]
      .filter(Boolean)
      .join(', ')}`
  if (course.until) return `Уроки открыты до ${course.until}`
  return null
}

/** Курс в «Моих курсах»: даты, формат, ближайшее занятие, вход в Zoom и в сам курс. */
export function CabinetCourseCard({ course }: { course: CourseView }) {
  const line = status(course)
  const zoom =
    course.phase !== 'cancelled' && course.next?.slot === 'zoom' ? course.next.href : null
  return (
    <li className={styles.card}>
      <h3 className={styles.title}>{course.title}</h3>
      {course.person && <p className={styles.line}>Слушатель: {course.person}</p>}
      <ul className={styles.facts}>
        <li>
          <CalendarDays size={20} strokeWidth={1.75} aria-hidden />
          {course.period}
        </li>
        <li>
          {course.offline ? (
            <MapPin size={20} strokeWidth={1.75} aria-hidden />
          ) : (
            <Video size={20} strokeWidth={1.75} aria-hidden />
          )}
          {course.offline ? 'Очно в учебном центре' : 'Онлайн в Zoom'}
        </li>
      </ul>
      {line && <p className={styles.line}>{line}</p>}
      <div className={styles.actions}>
        <ButtonLink href={`/cabinet/courses/${course.id}`} variant={zoom ? 'outline' : 'primary'}>
          Открыть курс
          <ArrowRight size={20} strokeWidth={1.75} aria-hidden />
        </ButtonLink>
        {course.certificate && (
          <ButtonLink href={course.certificate} variant="outline" download>
            <Award size={20} strokeWidth={1.75} aria-hidden />
            Сертификат
          </ButtonLink>
        )}
        {zoom && (
          <ButtonLink href={zoom} external>
            <Video size={20} strokeWidth={1.75} aria-hidden />
            Войти в Zoom
          </ButtonLink>
        )}
      </div>
    </li>
  )
}
