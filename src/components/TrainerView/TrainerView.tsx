import Image from 'next/image'
import Link from 'next/link'
import type { CourseCard as Card, LaunchItem } from '@/lib/catalog'
import type { getTrainer } from '@/lib/trainers'
import { BackLink } from '../BackLink/BackLink'
import { ButtonLink } from '../Button/Button'
import { CardGrid } from '../CardGrid/CardGrid'
import { CourseCard } from '../CourseCard/CourseCard'
import { LaunchList } from '../LaunchList/LaunchList'
import { PageShell } from '../PageShell/PageShell'
import { TextRows } from '../TextRows/TextRows'
import styles from './TrainerView.module.css'

type Data = NonNullable<Awaited<ReturnType<typeof getTrainer>>>

type Props = {
  data: Data
  /** Курсы тренера карточками каталога (с ближайшим стартом). */
  courses: Card[]
  /** Группы тренера, куда можно записаться. */
  launches: LaunchItem[]
}

/**
 * Страница тренера (18.12.2026): тёмный первый экран — портрет, имя, должность, коротко о нём и
 * ближайшая группа с записью; ниже все группы, резюме строками «раздел — текст» и курсы карточками.
 */
export function TrainerView({ data, courses, launches }: Props) {
  const { trainer, card } = data
  const lead = [trainer.position?.trim(), card.experience].filter(Boolean).join('. ') || null
  const next = launches[0]
  return (
    <PageShell band>
      <header className={styles.hero}>
        {card.photo && (
          <div className={styles.photo}>
            <Image
              src={card.photo.url}
              alt={card.photo.alt}
              fill
              priority
              sizes="(min-width: 960px) 280px, 160px"
            />
          </div>
        )}
        <div className={styles.about}>
          <Link href="/trainers" className={styles.back}>
            Тренеры
          </Link>
          <h1 className={styles.name}>{trainer.title}</h1>
          {lead && <p className={styles.lead}>{lead}</p>}
          {trainer.qualification && <p className={styles.qualification}>{trainer.qualification}</p>}
          {next?.course && (
            <div className={styles.next}>
              <p className={styles.nextText}>
                Ближайшая группа: {next.period}
                <span>{next.course.shortTitle}</span>
              </p>
              <ButtonLink href={`/courses/${next.course.slug}`}>Подробнее о курсе</ButtonLink>
            </div>
          )}
        </div>
      </header>
      {launches.length > 1 && (
        <section className={styles.block} aria-labelledby="trainer-launches">
          <h2 id="trainer-launches" className={styles.title}>
            Ближайшие группы
          </h2>
          <LaunchList launches={launches.slice(0, 5)} showTrainer={false} />
        </section>
      )}
      <div className={styles.resume}>
        <TextRows markup={trainer.resume} />
      </div>
      {(courses.length > 1 || launches.length === 0) && courses.length > 0 && (
        <section className={styles.block} aria-labelledby="trainer-courses">
          <h2 id="trainer-courses" className={styles.title}>
            {courses.length > 1 ? 'Курсы тренера' : 'Курс тренера'}
          </h2>
          <CardGrid>
            {courses.map((course) => (
              <CourseCard key={course.id} course={course} variant="row" />
            ))}
          </CardGrid>
        </section>
      )}
      <div className={styles.end}>
        <BackLink href="/trainers">Все тренеры</BackLink>
      </div>
    </PageShell>
  )
}
