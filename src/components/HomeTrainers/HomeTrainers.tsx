import type { TrainerCardData } from '@/lib/trainers'
import { TrainerCard } from '../TrainerCard/TrainerCard'
import styles from './HomeTrainers.module.css'

/** Тренеры на главной: до 8 карточек, по 2 в ряд на телефоне и по 4 от 960 px. Выбор — в админке. */
export function HomeTrainers({ trainers }: { trainers: TrainerCardData[] }) {
  return (
    <ul className={styles.grid}>
      {trainers.map((trainer) => (
        <TrainerCard key={trainer.slug} trainer={trainer} />
      ))}
    </ul>
  )
}
