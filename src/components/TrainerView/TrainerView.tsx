import Image from 'next/image'
import Link from 'next/link'
import type { getTrainer } from '@/lib/trainers'
import { BackLink } from '../BackLink/BackLink'
import { BodyText } from '../BodyText/BodyText'
import { PageIntro } from '../PageIntro/PageIntro'
import { PageShell } from '../PageShell/PageShell'
import styles from './TrainerView.module.css'

type Data = NonNullable<Awaited<ReturnType<typeof getTrainer>>>

/** Резюме тренера: слева фото, справа должность, квалификация, курсы и резюме. */
export function TrainerView({ data }: { data: Data }) {
  const { trainer, card, courses } = data
  return (
    <PageShell>
      <PageIntro title={trainer.title} lead={trainer.position} />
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
          {trainer.qualification && <p className={styles.qualification}>{trainer.qualification}</p>}
          {courses.length > 0 && (
            <section className={styles.block} aria-labelledby="trainer-courses">
              <h2 id="trainer-courses">Курсы</h2>
              <ul className={styles.courses}>
                {courses.map((course) => (
                  <li key={course.slug}>
                    <Link href={`/courses/${course.slug}`} className={styles.course}>
                      {course.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <BodyText markup={trainer.resume} />
          <BackLink href="/trainers">Все тренеры</BackLink>
        </div>
      </div>
    </PageShell>
  )
}
