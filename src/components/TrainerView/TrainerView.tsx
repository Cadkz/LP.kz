import Image from 'next/image'
import type { CourseCard as Card, LaunchItem } from '@/lib/catalog'
import type { getTrainer } from '@/lib/trainers'
import { BackLink } from '../BackLink/BackLink'
import { BodyText } from '../BodyText/BodyText'
import { CardGrid } from '../CardGrid/CardGrid'
import { CourseCard } from '../CourseCard/CourseCard'
import { LaunchList } from '../LaunchList/LaunchList'
import { PageIntro } from '../PageIntro/PageIntro'
import { PageShell } from '../PageShell/PageShell'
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
 * Резюме тренера: слева фото, справа ближайшие группы с «Записаться», квалификация и резюме;
 * ниже на всю ширину — курсы тренера карточками (аудит навигации 14.12.2026).
 */
export function TrainerView({ data, courses, launches }: Props) {
  const { trainer, card } = data
  const lead = [trainer.position?.trim(), card.experience].filter(Boolean).join(' · ') || null
  return (
    <PageShell>
      <PageIntro title={trainer.title} lead={lead} />
      <div className={styles.layout}>
        <div>
          {card.photo && (
            <div className={styles.photo}>
              <Image
                src={card.photo.url}
                alt={card.photo.alt}
                fill
                priority
                sizes="(min-width: 960px) 280px, 100vw"
              />
            </div>
          )}
        </div>
        <div className={styles.main}>
          {launches.length > 0 && (
            <section className={styles.block} aria-labelledby="trainer-launches">
              <h2 id="trainer-launches" className={styles.title}>
                Ближайшие группы
              </h2>
              <LaunchList launches={launches.slice(0, 5)} />
            </section>
          )}
          {trainer.qualification && <p className={styles.qualification}>{trainer.qualification}</p>}
          <BodyText markup={trainer.resume} />
        </div>
      </div>
      {courses.length > 0 && (
        <section className={styles.courses} aria-labelledby="trainer-courses">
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
      <BackLink href="/trainers">Все тренеры</BackLink>
    </PageShell>
  )
}
