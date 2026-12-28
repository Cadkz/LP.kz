import { untilText } from '@/domain/invoiceTime.mjs'
import type { CourseView } from '@/lib/cabinet/data'
import { formatKzt } from '@/lib/format'
import { ButtonLink } from '../Button/Button'
import { CabinetBack } from '../CabinetBack/CabinetBack'
import { CabinetCourseAside } from '../CabinetCourseAside/CabinetCourseAside'
import { CabinetLesson } from '../CabinetLesson/CabinetLesson'
import { CabinetNote } from '../CabinetNote/CabinetNote'
import { CabinetSurvey } from '../CabinetSurvey/CabinetSurvey'
import { PageIntro } from '../PageIntro/PageIntro'
import styles from './CabinetCourse.module.css'

type Props = {
  course: CourseView
  address: string | null
  phone: { label: string; href: string } | null
  /** Смотрит сотрудник: менять нельзя. */
  preview: boolean
  /** Почта входа — подставим в анкету. */
  email: string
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
          <p>
            Эта группа отменена. Менеджер свяжется с вами: перейдёте в другую группу или вернём
            деньги — как вам удобнее.
          </p>
          {call}
        </CabinetNote>
      )}
      {course.daysUnsure && course.phase !== 'cancelled' && course.lessons.length > 1 && (
        <CabinetNote>
          <p>
            Дни уточняются: точно известны старт и время, остальные дни занятий центр подтвердит
            здесь.
          </p>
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
      {course.access === 'refunded' && (
        <CabinetNote>
          <p>Деньги за курс возвращены, поэтому уроки закрыты. Ваш сертификат остаётся с вами.</p>
        </CabinetNote>
      )}
      {(locked || course.access === 'booked') && (
        <CabinetNote>
          {course.paysOther ? (
            <p>
              Место за вами. {course.offline ? 'Записи' : 'Ссылки на занятия и записи'} пока
              закрыты: уточните у того, кто вас записал.
            </p>
          ) : (
            <>
              <p>
                Место забронировано.
                {course.left
                  ? ` Осталось оплатить ${formatKzt(course.left)} ${untilText(course.leftUntil)}.`
                  : ''}{' '}
                После полной оплаты здесь откроются{' '}
                {course.offline ? 'записи уроков' : 'ссылки на занятия в Zoom и записи уроков'}.
              </p>
              <ButtonLink href={course.payHref}>Оплатить остаток</ButtonLink>
            </>
          )}
        </CabinetNote>
      )}
    </>
  )
}

/**
 * Курс в кабинете (18.12.2026): слева уроки по порядку — до занятия Zoom, после запись на том же
 * месте; справа колонка с датами, тренером, прогрессом, программой и сертификатом. С последнего дня
 * курса над уроками — анкета слушателя: по ней выписывают сертификат.
 */
export function CabinetCourse({ course, address, phone, preview, email }: Props) {
  const survey = course.survey?.state === 'open' ? course.survey : null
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
            {survey && (
              <CabinetSurvey
                member={survey.member}
                prefill={{ ...survey.prefill, email }}
                disabled={preview}
              />
            )}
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
          </div>
        </div>
      </div>
    </>
  )
}
