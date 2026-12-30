import Image from 'next/image'
import Link from 'next/link'
import type { CourseCard as Card, LaunchItem } from '@/lib/catalog'
import type { HomeReview } from '@/lib/homePage'
import type { getTrainer } from '@/lib/trainers'
import { BackLink } from '../BackLink/BackLink'
import { CardGrid } from '../CardGrid/CardGrid'
import { CourseCard } from '../CourseCard/CourseCard'
import { LaunchList } from '../LaunchList/LaunchList'
import { PageShell } from '../PageShell/PageShell'
import { TextRows } from '../TextRows/TextRows'
import { TrainerReviews } from '../TrainerReviews/TrainerReviews'
import styles from './TrainerView.module.css'

type Data = NonNullable<Awaited<ReturnType<typeof getTrainer>>>

type Props = {
  data: Data
  /** Курсы тренера карточками каталога (с ближайшим стартом). */
  courses: Card[]
  /** Группы тренера, куда можно записаться. */
  launches: LaunchItem[]
  /** Отзывы о курсах тренера (getCoursesReviews). */
  reviews: { reviews: HomeReview[]; total: number }
}

/** Сколько групп рядом с фото. */
const NEAREST = 2

/**
 * Страница тренера: портрет, рядом имя, должность, квалификация и две ближайшие группы (аудит
 * 25.12.2026, № 37: под длинным резюме их не находили); резюме строками «раздел — текст»; остальные
 * группы; отзывы о его курсах; курсы карточками.
 */
export function TrainerView({ data, courses, launches, reviews }: Props) {
  const { trainer, card } = data
  const lead = [trainer.position?.trim(), card.experience].filter(Boolean).join('. ') || null
  return (
    <PageShell>
      <header className={card.photo ? `${styles.hero} ${styles.withPhoto}` : styles.hero}>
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
          <Link href="/trainers" className={`${styles.back} touch-zone`}>
            Тренеры
          </Link>
          <h1 className={styles.name}>{trainer.title}</h1>
          {lead && <p className={styles.lead}>{lead}</p>}
          {trainer.qualification && <p className={styles.qualification}>{trainer.qualification}</p>}
          {launches.length > 0 && (
            <section className={styles.groups} aria-labelledby="trainer-launches">
              <h2 id="trainer-launches" className={styles.groupsTitle}>
                {launches.length > 1 ? 'Ближайшие группы' : 'Ближайшая группа'}
              </h2>
              <LaunchList launches={launches.slice(0, NEAREST)} showTrainer={false} zone />
            </section>
          )}
        </div>
      </header>
      <div className={styles.resume}>
        <TextRows markup={trainer.resume} />
      </div>
      {launches.length > NEAREST && (
        <section className={styles.block} aria-labelledby="trainer-more">
          <h2 id="trainer-more" className={styles.title}>
            Другие группы тренера
          </h2>
          <LaunchList launches={launches.slice(NEAREST, 5)} showTrainer={false} />
        </section>
      )}
      <TrainerReviews {...reviews} courses={data.courses} />
      {(courses.length > 1 || launches.length === 0) && courses.length > 0 && (
        <section className={styles.block} aria-labelledby="trainer-courses">
          <h2 id="trainer-courses" className={styles.title}>
            {courses.length > 1 ? 'Курсы тренера' : 'Курс тренера'}
          </h2>
          <CardGrid four={courses.length === 4}>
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
