import { Award, CalendarDays, Clock, FileText, MapPin, UserRound, Video } from 'lucide-react'
import Link from 'next/link'
import type { CourseView } from '@/lib/cabinet/data'
import { BackLink } from '../BackLink/BackLink'
import { ButtonLink } from '../Button/Button'
import { CabinetCertificateName } from '../CabinetCertificateName/CabinetCertificateName'
import { CabinetLesson } from '../CabinetLesson/CabinetLesson'
import { CabinetNote } from '../CabinetNote/CabinetNote'
import { PageIntro } from '../PageIntro/PageIntro'
import styles from './CabinetCourse.module.css'

type Props = {
  course: CourseView
  address: string | null
  phone: { label: string; href: string } | null
  /** Смотрит сотрудник: менять нельзя. */
  preview: boolean
}

const ICON = { size: 20, strokeWidth: 1.75, 'aria-hidden': true } as const

function Facts({ course, address }: Pick<Props, 'course' | 'address'>) {
  const { trainer } = course
  return (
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
  )
}

/** Курс в кабинете: даты, формат, тренер, программа и уроки по порядку. */
export function CabinetCourse({ course, address, phone, preview }: Props) {
  const locked = course.lessons.some((lesson) => lesson.slot === 'recording-locked')
  const call = phone && (
    <p>
      Позвоните нам: <a href={phone.href}>{phone.label}</a>
    </p>
  )
  return (
    <>
      <PageIntro title={course.title} lead={course.person ? `Слушатель: ${course.person}` : null} />
      <div className={styles.course}>
        <Facts course={course} address={address} />
        {course.program && (
          <div>
            <ButtonLink href={course.program} variant="outline" external>
              <FileText {...ICON} />
              Программа курса (PDF)
            </ButtonLink>
          </div>
        )}
        {course.certificate && (
          <section className={styles.certificate} aria-labelledby="certificate">
            <h2 id="certificate" className={styles.heading}>
              Ваш сертификат готов
            </h2>
            <ButtonLink href={course.certificate} download>
              <Award {...ICON} />
              Скачать сертификат (PDF)
            </ButtonLink>
            <ButtonLink href="/cabinet/help?about=certificate" variant="text">
              Нашли ошибку?
            </ButtonLink>
          </section>
        )}
        {course.phase === 'cancelled' && (
          <CabinetNote warning>
            <p>Эта группа отменена. Менеджер свяжется с вами: вернём деньги или перенесём.</p>
            {call}
          </CabinetNote>
        )}
        {course.access === 'expired' && (
          <CabinetNote>
            <p>
              Доступ к урокам закончился.
              {course.certificate ? ' Сертификат можно скачать в любое время.' : ''}
            </p>
            {phone && (
              <p>
                Нужны уроки ещё раз? Позвоните нам: <a href={phone.href}>{phone.label}</a>
              </p>
            )}
          </CabinetNote>
        )}
        {(locked || course.access === 'booked') && (
          <CabinetNote>
            <p>
              {course.paysOther
                ? 'Записи уроков пока закрыты, занятия идут по расписанию. Вопросы — вашему менеджеру или тому, кто записал вас на курс.'
                : 'Записи уроков откроются после полной оплаты курса. На занятия можно приходить уже сейчас.'}
            </p>
          </CabinetNote>
        )}
        {course.lessons.length > 0 && (
          <section aria-labelledby="lessons">
            <h2 id="lessons" className={styles.heading}>
              Уроки
            </h2>
            <ol className={styles.lessons}>
              {course.lessons.map((lesson) => (
                <CabinetLesson key={lesson.n} lesson={lesson} />
              ))}
            </ol>
            {course.until && (
              <p className={styles.until}>Уроки и записи открыты до {course.until} включительно.</p>
            )}
          </section>
        )}
        {course.nameCheck && <CabinetCertificateName {...course.nameCheck} disabled={preview} />}
        {course.phase === 'past' && !course.certificate && (
          <p className={styles.until}>Сертификат появится на этой странице, когда будет готов.</p>
        )}
      </div>
      <BackLink href="/cabinet">Все мои курсы</BackLink>
    </>
  )
}
