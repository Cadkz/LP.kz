import type { CourseView } from '@/lib/cabinet/data'
import { CabinetBack } from '../CabinetBack/CabinetBack'
import { CabinetCertificateName } from '../CabinetCertificateName/CabinetCertificateName'
import { CabinetCourseAside } from '../CabinetCourseAside/CabinetCourseAside'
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

/** Почему уроки закрыты или что случилось с группой — над уроками. */
function Notes({ course, phone }: Pick<Props, 'course' | 'phone'>) {
  const locked = course.lessons.some((lesson) => lesson.slot === 'recording-locked')
  const call = phone && (
    <p>
      Позвоните нам: <a href={phone.href}>{phone.label}</a>
    </p>
  )
  return (
    <>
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
    </>
  )
}

/**
 * Курс в кабинете (18.12.2026): слева уроки по порядку — до занятия Zoom, после запись на том же
 * месте; справа колонка с датами, тренером, прогрессом, программой и сертификатом.
 */
export function CabinetCourse({ course, address, phone, preview }: Props) {
  return (
    <>
      <CabinetBack href="/cabinet">Мои курсы</CabinetBack>
      <PageIntro title={course.title} lead={course.person ? `Слушатель: ${course.person}` : null} />
      <div className={styles.frame}>
        <div className={styles.course}>
          <div className={styles.side}>
            <CabinetCourseAside course={course} address={address} />
          </div>
          <div className={styles.main}>
            <Notes course={course} phone={phone} />
            {course.lessons.length > 0 && (
              <section aria-labelledby="lessons">
                <div className={styles.head}>
                  <h2 id="lessons" className={styles.heading}>
                    Уроки
                  </h2>
                  {course.until && (
                    <p className={styles.until}>Уроки и записи открыты до {course.until}</p>
                  )}
                </div>
                <ol className={styles.lessons}>
                  {course.lessons.map((lesson) => (
                    <CabinetLesson key={lesson.n} lesson={lesson} />
                  ))}
                </ol>
              </section>
            )}
            {course.nameCheck && (
              <CabinetCertificateName {...course.nameCheck} disabled={preview} />
            )}
          </div>
        </div>
      </div>
    </>
  )
}
