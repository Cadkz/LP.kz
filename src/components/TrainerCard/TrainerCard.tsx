import { UserRound } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import type { TrainerCardData } from '@/lib/trainers'
import styles from './TrainerCard.module.css'

/**
 * Карточка тренера: фото (или значок), имя, опыт (или должность), что ведёт. Ведёт на резюме.
 * compact — в ленте на главной: фото квадратом, карточка уже.
 */
export function TrainerCard({
  trainer,
  compact = false,
}: {
  trainer: TrainerCardData
  compact?: boolean
}) {
  const note = trainer.experience ?? trainer.position
  return (
    <li data-reveal="">
      <Link
        href={`/trainers/${trainer.slug}`}
        className={compact ? `${styles.card} ${styles.compact}` : styles.card}
      >
        <div className={styles.photo}>
          {trainer.photo ? (
            <Image
              src={trainer.photo.url}
              alt={trainer.photo.alt}
              fill
              sizes={
                compact
                  ? '(min-width: 1200px) 224px, (min-width: 640px) 30vw, 45vw'
                  : '(min-width: 960px) 384px, (min-width: 640px) 50vw, 100vw'
              }
            />
          ) : (
            <UserRound size={24} strokeWidth={1.75} aria-hidden />
          )}
        </div>
        <div className={styles.text}>
          <h3 className={styles.name}>{trainer.title}</h3>
          {note && <p className={styles.position}>{note}</p>}
          {trainer.teaches && (
            <p className={styles.teaches}>
              <span className={styles.teachesLabel}>Ведёт: </span>
              {trainer.teaches}
            </p>
          )}
        </div>
      </Link>
    </li>
  )
}
