import { Lock, MapPin, Video } from 'lucide-react'
import type { LessonView } from '@/lib/cabinet/data'
import { ButtonLink } from '../Button/Button'
import { CabinetRecording } from '../CabinetRecording/CabinetRecording'
import styles from './CabinetLesson.module.css'

/** Что справа от урока: до занятия — Zoom, после — запись на том же месте. */
function Slot({ lesson, name }: { lesson: LessonView; name: string }) {
  if (lesson.slot === 'zoom' && lesson.href)
    return (
      <ButtonLink href={lesson.href} variant={lesson.next ? 'primary' : 'outline'} external>
        <Video size={20} strokeWidth={1.75} aria-hidden />
        Войти в Zoom
      </ButtonLink>
    )
  if (lesson.slot === 'recording' && lesson.href)
    return <CabinetRecording title={name} href={lesson.href} embed={lesson.embed} />
  if (lesson.slot === 'recording-locked')
    return (
      <span className={styles.state}>
        <Lock size={16} strokeWidth={1.75} aria-hidden />
        Запись пока закрыта
      </span>
    )
  if (lesson.slot === 'place')
    return (
      <span className={styles.state}>
        <MapPin size={16} strokeWidth={1.75} aria-hidden />В учебном центре
      </span>
    )
  const text = {
    'zoom-wait': 'Ссылка Zoom появится здесь перед занятием',
    'recording-wait': 'Запись скоро появится',
    done: 'Занятие прошло',
  }[lesson.slot as string]
  return <span className={styles.state}>{text}</span>
}

/** Урок в списке: номер, тема, день и время, кнопка. Ближайшее занятие выделено. */
export function CabinetLesson({ lesson }: { lesson: LessonView }) {
  const name = lesson.title ?? `Урок ${lesson.n}`
  return (
    <li className={lesson.next ? `${styles.lesson} ${styles.next}` : styles.lesson}>
      <span className={styles.number} aria-hidden>
        {lesson.n}
      </span>
      <div className={styles.about}>
        {lesson.next && <p className={styles.label}>Ближайшее занятие</p>}
        <h3 className={styles.title}>{name}</h3>
        {lesson.day && (
          <p className={styles.when}>
            {lesson.day}
            {lesson.time && (
              <>
                , <span className={styles.time}>{lesson.time}</span>
              </>
            )}
          </p>
        )}
      </div>
      <Slot lesson={lesson} name={name} />
    </li>
  )
}
