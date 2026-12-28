import { ButtonLink } from '../Button/Button'
import styles from './PayNext.module.css'

export type PayNextCourse = { title: string; rows: [label: string, value: string][] }

export type PayNextInfo = {
  /** Первое занятие, время, место; даты доплаты у курсов разные — и она. */
  courses: PayNextCourse[]
  /** Остаток словами: «100 000 ₸ не позже 10 января 2027»; оплачено всё — null. */
  rest: string | null
  /** Ссылки на занятия есть только у онлайн-групп. */
  online: boolean
  /** Почта для входа в кабинет; кабинет выключен — null. */
  cabinetEmail: string | null
  company: boolean
  mailed: boolean
}

/**
 * «Что дальше» после оплаты (аудит 28.12.2026, № 3): когда и где первое занятие, до какого дня доплатить
 * и где искать ссылку на урок. Даты — те же, что в письме и в кабинете.
 */
export function PayNext({ info, quiet }: { info: PayNextInfo; quiet: boolean }) {
  const { courses, rest, online, cabinetEmail, company, mailed } = info
  const inside = online ? 'ссылка на занятия, записи уроков' : 'расписание, записи уроков'
  return (
    <section className={styles.next} aria-labelledby="pay-next">
      <h2 id="pay-next" className={styles.title}>
        Что дальше
      </h2>
      {courses.map((course) => (
        <div key={course.title} className={styles.course}>
          {courses.length > 1 && <h3 className={styles.name}>{course.title}</h3>}
          <dl className={styles.rows}>
            {course.rows.map(([label, value]) => (
              <div key={label} className={styles.row}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
      <ol className={styles.steps}>
        {rest && (
          <li>
            Оплатите остаток {rest}.
            {online && ' После этого откроются ссылки на занятия и записи уроков.'}
          </li>
        )}
        {cabinetEmail && (
          <li>
            {company
              ? `Каждый сотрудник входит в личный кабинет со своей почтой: там ${inside} и сертификат.`
              : `Откройте личный кабинет с почтой ${cabinetEmail}: там ${inside} и сертификат. Если вы там впервые, нажмите «Зарегистрироваться».`}
          </li>
        )}
        {mailed && <li>Накануне старта пришлём напоминание на почту.</li>}
      </ol>
      {cabinetEmail && !company && (
        <ButtonLink href="/cabinet" variant={quiet ? 'outline' : 'primary'}>
          Открыть личный кабинет
        </ButtonLink>
      )}
    </section>
  )
}
