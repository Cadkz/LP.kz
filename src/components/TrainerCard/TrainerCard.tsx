import { ArrowUpRight, UserRound } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { type TrainerCardData, trainerName } from '@/lib/trainers'
import styles from './TrainerCard.module.css'

/**
 * Карточка тренера (арт-дирекшн 08.12.2026: преподаватели — главные герои): портрет 4 : 5 в
 * единой тёплой ч/б обработке, «Эксперт / 01», имя, факт из поля
 * «Опыт — коротко для карточки» (пусто — должность), что ведёт, стрелка к полному резюме.
 * compact — лента на главной: подписи мельче.
 */
export function TrainerCard({
  trainer,
  compact = false,
  row = false,
  index,
}: {
  trainer: TrainerCardData
  compact?: boolean
  /** Страница курса: на телефоне карточка строкой — портрет слева, текст справа. */
  row?: boolean
  /** Номер в ленте главной: «Эксперт / 01». */
  index?: number
}) {
  const note = trainer.experience ?? trainer.position
  return (
    <li data-reveal="">
      <Link
        href={`/trainers/${trainer.slug}`}
        className={[styles.card, compact && styles.compact, row && styles.row]
          .filter(Boolean)
          .join(' ')}
        title={trainer.title}
      >
        <div className={styles.photo}>
          {trainer.photo ? (
            <Image
              src={trainer.photo.url}
              alt={trainer.photo.alt}
              fill
              sizes={
                compact
                  ? '(min-width: 1200px) 282px, (min-width: 960px) 30vw, 45vw'
                  : row
                    ? '(min-width: 960px) 384px, (min-width: 640px) 50vw, 112px'
                    : '(min-width: 960px) 384px, (min-width: 640px) 50vw, 100vw'
              }
            />
          ) : (
            <UserRound size={24} strokeWidth={1.75} aria-hidden />
          )}
        </div>
        <div className={styles.text}>
          {index !== undefined && (
            <p className={styles.index}>Эксперт / {String(index).padStart(2, '0')}</p>
          )}
          <h3 className={styles.name}>{trainerName(trainer.title)}</h3>
          {note && <p className={styles.position}>{note}</p>}
          {trainer.teaches && <p className={styles.teaches}>{trainer.teaches}</p>}
          <span className={styles.more}>
            Полное резюме
            <ArrowUpRight size={16} strokeWidth={1.75} aria-hidden="true" />
          </span>
        </div>
      </Link>
    </li>
  )
}
