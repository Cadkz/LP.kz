import { Check, Lock, MapPin, ShieldAlert, Video } from 'lucide-react'
import type { LessonView } from '@/lib/cabinet/data'
import { ButtonLink } from '../Button/Button'
import { CabinetRecording, RECORDING_RULE } from '../CabinetRecording/CabinetRecording'
import styles from './CabinetLesson.module.css'

/** Занятие уже было: справа запись, её ожидание или «прошло». */
const OVER = new Set(['recording', 'recording-wait', 'recording-locked', 'done'])

/** Что справа от урока: до занятия — Zoom, после — запись на том же месте. */
function Slot({ lesson, name }: { lesson: LessonView; name: string }) {
  if (lesson.slot === 'zoom' && lesson.href)
    return (
      <ButtonLink
        href={lesson.href}
        variant={lesson.next ? 'primary' : 'outline'}
        size={lesson.next ? 'md' : 'sm'}
        external
      >
        <Video size={lesson.next ? 20 : 16} strokeWidth={1.75} aria-hidden />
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
  if (lesson.slot === 'zoom-locked')
    return (
      <span className={styles.state}>
        <Lock size={16} strokeWidth={1.75} aria-hidden />
        Zoom — после оплаты
      </span>
    )
  if (lesson.slot === 'place')
    return (
      <span className={styles.state}>
        <MapPin size={16} strokeWidth={1.75} aria-hidden />В учебном центре
      </span>
    )
  const text = {
    'zoom-wait': 'Ссылка Zoom — перед занятием',
    'recording-wait': 'Запись скоро появится',
    done: 'Занятие прошло',
  }[lesson.slot as string]
  return <span className={styles.state}>{text}</span>
}

/**
 * Урок строкой (18.12.2026): номер (прошедший — галочкой), тема, день и время, справа Zoom или
 * запись. Ближайшее занятие — красной чертой слева и подписью.
 */
export function CabinetLesson({ lesson }: { lesson: LessonView }) {
  const name = lesson.title ?? `Урок ${lesson.n}`
  const over = OVER.has(lesson.slot)
  const cls = [styles.lesson, lesson.next && styles.next, over && styles.over]
    .filter(Boolean)
    .join(' ')
  return (
    <li className={cls}>
      <span className={styles.number}>
        {over ? (
          <>
            <Check size={16} strokeWidth={2} aria-hidden />
            <span className={styles.hidden}>Урок {lesson.n}, прошёл</span>
          </>
        ) : (
          <span aria-hidden>{lesson.n}</span>
        )}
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
        {!lesson.day && !over && <p className={styles.when}>Дни уточняются</p>}
        {lesson.slot === 'recording' && lesson.href && (
          <p className={styles.rule}>
            <ShieldAlert size={16} strokeWidth={1.75} aria-hidden />
            {RECORDING_RULE}
          </p>
        )}
      </div>
      <Slot lesson={lesson} name={name} />
    </li>
  )
}
