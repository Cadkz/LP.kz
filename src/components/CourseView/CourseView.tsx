import Image from 'next/image'
import Link from 'next/link'
import { coverSrc } from '@/domain/courseCover.mjs'
import type { getCourse } from '@/lib/catalog'
import { trainerCard } from '@/lib/trainers'
import { BackLink } from '../BackLink/BackLink'
import { BodyText } from '../BodyText/BodyText'
import { CardGrid } from '../CardGrid/CardGrid'
import { CourseConditions } from '../CourseConditions/CourseConditions'
import { LaunchList } from '../LaunchList/LaunchList'
import { PageIntro } from '../PageIntro/PageIntro'
import { PageShell } from '../PageShell/PageShell'
import { TrainerCard } from '../TrainerCard/TrainerCard'
import styles from './CourseView.module.css'

type Data = NonNullable<Awaited<ReturnType<typeof getCourse>>>

/**
 * Страница курса (шаблон «Товар» cad.kz): слева — обложка направления, запуски, описание и программа, тренеры; справа
 * закреплённые «Условия обучения» с кнопкой по статусу.
 */
export function CourseView({ data }: { data: Data }) {
  const { doc, card, launches, trainers, topics, software, installment } = data
  const tags = [
    ...topics.map((t) => ({ href: `/courses?topic=${t.slug}`, title: t.title })),
    ...software.map((s) => ({ href: `/courses?software=${s.slug}`, title: s.title })),
  ]
  return (
    <PageShell>
      <PageIntro title={doc.title} lead={doc.summary} />
      <div className={styles.layout}>
        <div className={styles.cover}>
          <Image
            src={coverSrc(card.cover)}
            alt=""
            fill
            priority
            sizes="(min-width: 1200px) 792px, (min-width: 960px) 64vw, 92vw"
          />
        </div>
        <div className={styles.main}>
          {tags.length > 0 && (
            <ul className={styles.tags} aria-label="Темы и программы">
              {tags.map((tag) => (
                <li key={tag.href}>
                  <Link href={tag.href} className={styles.tag}>
                    {tag.title}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <section className={styles.block} aria-labelledby="launches">
            <h2 id="launches">Ближайшие запуски</h2>
            {launches.length ? (
              <LaunchList launches={launches} showCourse={false} />
            ) : (
              <p className={styles.empty}>
                Дат пока нет. Курс проводим для корпоративных групп от 5 человек — оставьте заявку,
                и менеджер подберёт даты.
              </p>
            )}
          </section>
          {doc.description?.trim() && (
            <section className={styles.block} aria-label="Описание и программа">
              <BodyText markup={doc.description} />
            </section>
          )}
          {trainers.length > 0 && (
            <section className={styles.block} aria-labelledby="trainers">
              <h2 id="trainers">{trainers.length > 1 ? 'Тренеры' : 'Тренер'}</h2>
              <CardGrid>
                {trainers.map((trainer) => (
                  <TrainerCard key={trainer.id} trainer={trainerCard(trainer)} />
                ))}
              </CardGrid>
            </section>
          )}
          <BackLink href="/courses">Все курсы</BackLink>
        </div>
        <div className={styles.aside}>
          <CourseConditions card={card} installment={installment} />
        </div>
      </div>
    </PageShell>
  )
}
