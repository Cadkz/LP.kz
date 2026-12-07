import { UserRound } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import type { TrainerCardData } from '@/lib/trainers'
import styles from './TrainerCard.module.css'

/** Карточка тренера: фото 3 : 4 (или значок), имя, должность. Ведёт на резюме. */
export function TrainerCard({ trainer }: { trainer: TrainerCardData }) {
  return (
    <li data-reveal="">
      <Link href={`/trainers/${trainer.slug}`} className={styles.card}>
        <div className={styles.photo}>
          {trainer.photo ? (
            <Image
              src={trainer.photo.url}
              alt={trainer.photo.alt}
              fill
              sizes="(min-width: 960px) 384px, (min-width: 640px) 50vw, 100vw"
            />
          ) : (
            <UserRound size={24} strokeWidth={1.75} aria-hidden />
          )}
        </div>
        <div className={styles.text}>
          <h3 className={styles.name}>{trainer.title}</h3>
          {trainer.position && <p className={styles.position}>{trainer.position}</p>}
        </div>
      </Link>
    </li>
  )
}
