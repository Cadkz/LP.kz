import { ArrowRight, MapPin, Video } from 'lucide-react'
import { astanaToday } from '@/domain/courseSchedule.mjs'
import { untilText } from '@/domain/invoiceTime.mjs'
import { addDays } from '@/domain/lessonDays.mjs'
import type { CourseView, LessonView } from '@/lib/cabinet/data'
import { formatKzt } from '@/lib/format'
import { ButtonLink } from '../Button/Button'
import { LaunchDate } from '../LaunchDate/LaunchDate'
import styles from './CabinetNextLesson.module.css'

const ICON = { size: 20, strokeWidth: 1.75, 'aria-hidden': true } as const

/** «Сегодня», «Завтра» или день недели и число. */
function when(lesson: LessonView) {
  const today = astanaToday(new Date())
  if (lesson.date === today) return 'сегодня'
  if (lesson.date === addDays(today, 1)) return 'завтра'
  return lesson.day
}

/**
 * Ближайшее занятие из всех курсов ученика — первым на «Моих курсах»: за ним сюда и приходят.
 * Ссылка Zoom уже есть — красная кнопка; нет — что будет вместо неё.
 */
export function CabinetNextLesson({ course }: { course: CourseView & { next: LessonView } }) {
  const lesson = course.next
  const day = when(lesson)
  const zoom = lesson.slot === 'zoom' ? lesson.href : null
  return (
    <section className={styles.next} aria-labelledby="next-lesson">
      <LaunchDate start={lesson.date} />
      <div className={styles.info}>
        <p className={styles.label}>Ближайшее занятие{day ? ` · ${day}` : ''}</p>
        <h2 id="next-lesson" className={styles.course}>
          {course.title}
        </h2>
        <p className={styles.lesson}>
          Урок {lesson.n} из {course.lessons.length}
          {lesson.title ? `: ${lesson.title}` : ''}
        </p>
        <p className={styles.facts}>
          {course.time && <span className={styles.time}>{course.time}</span>}
          <span>{course.offline ? 'Очно в учебном центре' : 'Онлайн в Zoom'}</span>
        </p>
      </div>
      <div className={styles.actions}>
        {zoom ? (
          <ButtonLink href={zoom} external>
            <Video {...ICON} />
            Войти в Zoom
          </ButtonLink>
        ) : (
          <p className={styles.state}>
            {course.left ? (
              `Место забронировано. Осталось оплатить ${formatKzt(course.left)} ${untilText(course.leftUntil)}`
            ) : lesson.slot === 'place' ? (
              <>
                <MapPin {...ICON} />
                Ждём вас в учебном центре
              </>
            ) : lesson.slot === 'zoom-locked' ? (
              'Ссылка Zoom откроется после полной оплаты'
            ) : (
              'Ссылка Zoom появится здесь перед занятием'
            )}
          </p>
        )}
        {course.left && <ButtonLink href={course.payHref}>Оплатить остаток</ButtonLink>}
        <ButtonLink href={`/cabinet/courses/${course.id}`} variant="outline">
          Открыть курс
          <ArrowRight {...ICON} />
        </ButtonLink>
      </div>
    </section>
  )
}
