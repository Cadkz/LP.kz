import { Award, CalendarDays, Clock, FileText, MapPin, UserRound, Video } from 'lucide-react'
import Link from 'next/link'
import type { CourseView } from '@/lib/cabinet/data'
import { ButtonLink } from '../Button/Button'
import { CabinetProgress } from '../CabinetProgress/CabinetProgress'
import styles from './CabinetCourseAside.module.css'

const ICON = { size: 20, strokeWidth: 1.75, 'aria-hidden': true } as const

/** Что с сертификатом сейчас: анкета ещё впереди, заполнена или ждём выдачи. */
function waiting(course: CourseView) {
  const { survey } = course
  if (survey?.state === 'done')
    return `Анкета отправлена. Сертификат выпишем на имя: ${survey.name}. Появится здесь, когда будет готов.`
  if (survey?.state === 'open') return 'Заполните анкету слушателя — по ней выпишем сертификат.'
  if (survey?.state === 'soon')
    return `С ${survey.opensOn} здесь откроется анкета слушателя — по ней выпишем сертификат.`
  return course.phase === 'past'
    ? 'Сертификат появится здесь, когда будет готов.'
    : 'Сертификат появится здесь после окончания курса.'
}

/** Сертификат: готов — скачать; нет — что для него нужно. */
function Certificate({ course }: { course: CourseView }) {
  if (course.certificate)
    return (
      <div className={styles.ready}>
        <p className={styles.readyTitle}>
          <Award {...ICON} />
          Ваш сертификат готов
        </p>
        <ButtonLink href={course.certificate} download block>
          Скачать сертификат (PDF)
        </ButtonLink>
        <ButtonLink href="/cabinet/help?about=certificate" variant="text">
          Нашли ошибку?
        </ButtonLink>
      </div>
    )
  if (course.phase === 'cancelled') return null
  return (
    <p className={styles.muted}>
      <Award {...ICON} />
      {waiting(course)}
    </p>
  )
}

/** Ближайшее занятие и вход в Zoom — на телефоне это первый экран, а не конец списка уроков. */
function Next({ course }: { course: CourseView }) {
  if (course.phase === 'cancelled') return null
  // Дни не подтверждены, старт прошёл: день не называем, но вход в Zoom не прячем.
  const lesson =
    course.next ??
    (course.daysUnsure ? course.lessons.find((one) => !one.day && !one.embed) : undefined)
  if (!lesson) return null
  const zoom = lesson.slot === 'zoom' ? lesson.href : null
  return (
    <div className={`${styles.part} ${styles.next}`}>
      <p className={styles.nextLabel}>Ближайшее занятие</p>
      <p className={styles.nextDay}>
        {lesson.day ? [lesson.day, lesson.time].filter(Boolean).join(', ') : 'Дни уточняются'}
      </p>
      {zoom ? (
        <ButtonLink href={zoom} external block>
          <Video {...ICON} />
          Войти в Zoom
        </ButtonLink>
      ) : (
        <p className={styles.muted}>
          {lesson.slot === 'place'
            ? 'Ждём вас в учебном центре.'
            : lesson.slot === 'zoom-locked'
              ? 'Ссылка Zoom откроется после полной оплаты.'
              : 'Ссылка Zoom появится здесь перед занятием.'}
        </p>
      )}
    </div>
  )
}

/**
 * Колонка страницы курса (18.12.2026): даты, время, где проходит, тренер, сколько занятий прошло,
 * программа и сертификат. От 1200 px — справа от уроков и не уезжает; уже — над уроками.
 */
export function CabinetCourseAside({
  course,
  address,
}: {
  course: CourseView
  address: string | null
}) {
  const { trainer } = course
  return (
    <aside className={styles.aside} aria-label="О курсе">
      <ul className={styles.facts}>
        <li>
          <CalendarDays {...ICON} />
          {course.period}
        </li>
        {course.time && (
          <li>
            <Clock {...ICON} />
            {course.time}
          </li>
        )}
        <li>
          {course.offline ? <MapPin {...ICON} /> : <Video {...ICON} />}
          {course.offline ? `Очно: ${address ?? 'в учебном центре'}` : 'Онлайн в Zoom'}
        </li>
        {trainer && (
          <li>
            <UserRound {...ICON} />
            <span>
              Тренер:{' '}
              {trainer.slug ? (
                <Link href={`/trainers/${trainer.slug}`}>{trainer.title}</Link>
              ) : (
                trainer.title
              )}
            </span>
          </li>
        )}
      </ul>
      <Next course={course} />
      {course.phase !== 'cancelled' && course.total > 0 && (
        <div className={styles.part}>
          <CabinetProgress passed={course.passed} total={course.total} unsure={course.daysUnsure} />
        </div>
      )}
      {course.program && (
        <div className={styles.part}>
          <ButtonLink href={course.program} variant="outline" external block>
            <FileText {...ICON} />
            Программа курса (PDF)
          </ButtonLink>
        </div>
      )}
      <div className={styles.part}>
        <Certificate course={course} />
      </div>
    </aside>
  )
}
