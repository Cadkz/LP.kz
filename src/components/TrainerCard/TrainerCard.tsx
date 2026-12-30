import { ArrowUpRight, CalendarDays } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { initials } from '@/domain/initials.mjs'
import { trainerName } from '@/domain/trainerName.mjs'
import type { TrainerCardData } from '@/lib/trainers'
import styles from './TrainerCard.module.css'

/**
 * Карточка тренера (арт-дирекшн 08.12.2026: преподаватели — главные герои): портрет 4 : 5 в
 * единой тёплой ч/б обработке, имя, факт из поля
 * «Опыт — коротко для карточки» (пусто — должность), что ведёт, стрелка к полному резюме.
 * compact — лента на главной: подписи мельче.
 */
export function TrainerCard({
  trainer,
  compact = false,
  row = false,
}: {
  trainer: TrainerCardData
  compact?: boolean
  /** Страница курса: на телефоне карточка строкой — портрет слева, текст справа. */
  row?: boolean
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
              data-zoom={trainer.photo.zoom ?? undefined}
              sizes={
                compact
                  ? '(min-width: 1200px) 300px, (min-width: 960px) 30vw, 50vw'
                  : row
                    ? '(min-width: 960px) 384px, (min-width: 640px) 50vw, 112px'
                    : '(min-width: 960px) 384px, (min-width: 640px) 50vw, 100vw'
              }
            />
          ) : (
            <span className={styles.letters} aria-hidden>
              {initials(trainerName(trainer.title))}
            </span>
          )}
        </div>
        <div className={styles.text}>
          <h3 className={styles.name}>{trainerName(trainer.title)}</h3>
          {note && <p className={styles.position}>{note}</p>}
          {trainer.teaches && <p className={styles.teaches}>{trainer.teaches}</p>}
          {trainer.next ? (
            <span className={styles.next}>
              <CalendarDays size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>
                Группа <span className={styles.period}>{trainer.next}</span>
              </span>
            </span>
          ) : (
            <span className={styles.more}>
              Полное резюме
              <ArrowUpRight size={16} strokeWidth={1.75} aria-hidden="true" />
            </span>
          )}
        </div>
      </Link>
    </li>
  )
}
