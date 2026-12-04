import Link from 'next/link'
import styles from './CourseNoDate.module.css'

/**
 * «Не подходит дата?» под запусками курса: вопрос менеджеру (WhatsApp или форма) и корпоративная
 * группа от 5 человек — раньше это было спрятано в кнопке курса.
 */
export function CourseNoDate({ course, whatsapp }: { course: string; whatsapp: string | null }) {
  return (
    <div className={styles.box}>
      <p className={styles.title}>Не подходит дата?</p>
      <p className={styles.text}>
        Напишите нам — подскажем ближайшие даты или соберём группу от 5 человек под вашу компанию.
      </p>
      <p className={styles.links}>
        {whatsapp ? (
          <a href={whatsapp} target="_blank" rel="noopener" className={styles.link}>
            Написать в WhatsApp
          </a>
        ) : (
          <Link href={`/request?kind=question&course=${course}`} className={styles.link}>
            Задать вопрос
          </Link>
        )}
        <Link href={`/request?kind=corporate&course=${course}`} className={styles.link}>
          Корпоративная группа
        </Link>
      </p>
    </div>
  )
}
