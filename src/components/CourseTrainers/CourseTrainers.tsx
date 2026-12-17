import { ArrowRight, UserRound } from 'lucide-react'
import Image from 'next/image'
import { trainerName } from '@/domain/trainerName.mjs'
import { trainerCard } from '@/lib/trainers'
import type { Trainer } from '../../../payload-types'
import { ButtonLink } from '../Button/Button'
import { CardGrid } from '../CardGrid/CardGrid'
import { CourseSection } from '../CourseSection/CourseSection'
import { TrainerCard } from '../TrainerCard/TrainerCard'
import styles from './CourseTrainers.module.css'

/** Больше — карточками в ряд: три крупных блока подряд слишком длинные. */
const FEATURED = 2

/** Тренер крупно: фото, имя, опыт, квалификация из админки, что ведёт, ссылка на резюме. */
function Featured({ trainer }: { trainer: Trainer }) {
  const card = trainerCard(trainer)
  const note = card.experience ?? card.position
  const qualification = trainer.qualification?.trim()
  return (
    <li className={styles.card} data-reveal="">
      <div className={styles.photo}>
        {card.photo ? (
          <Image
            src={card.photo.url}
            alt={card.photo.alt}
            fill
            sizes="(min-width: 640px) 240px, 112px"
          />
        ) : (
          <UserRound size={24} strokeWidth={1.75} aria-hidden />
        )}
      </div>
      <div className={styles.text}>
        <h3 className={styles.name}>{trainerName(card.title)}</h3>
        {note && <p className={styles.note}>{note}</p>}
        {qualification && qualification !== note && (
          <p className={styles.qualification}>{qualification}</p>
        )}
        {card.teaches && <p className={styles.teaches}>Ведёт: {card.teaches}</p>}
        <ButtonLink href={`/trainers/${card.slug}`} variant="text" className={styles.more}>
          Полное резюме
          <ArrowRight size={16} strokeWidth={1.75} aria-hidden />
        </ButtonLink>
      </div>
    </li>
  )
}

/**
 * Тренеры курса (аудит 15.12.2026): один или два — крупными блоками (на странице курса
 * преподаватель — довод записаться), больше — карточками, как в разделе «Тренеры».
 */
export function CourseTrainers({ trainers }: { trainers: Trainer[] }) {
  if (!trainers.length) return null
  return (
    <CourseSection id="trainers" title={trainers.length > 1 ? 'Тренеры' : 'Ваш тренер'}>
      {trainers.length <= FEATURED ? (
        <ul className={styles.list}>
          {trainers.map((trainer) => (
            <Featured key={trainer.id} trainer={trainer} />
          ))}
        </ul>
      ) : (
        <CardGrid>
          {trainers.map((trainer) => (
            <TrainerCard key={trainer.id} trainer={trainerCard(trainer)} row />
          ))}
        </CardGrid>
      )}
    </CourseSection>
  )
}
