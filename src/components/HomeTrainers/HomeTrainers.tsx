import type { TrainerCardData } from '@/lib/trainers'
import { CardSlider } from '../CardSlider/CardSlider'
import { TrainerCard } from '../TrainerCard/TrainerCard'

/** Тренеры на главной лентой со стрелками (до 12, выбор — в админке «Главная страница»). */
export function HomeTrainers({ trainers }: { trainers: TrainerCardData[] }) {
  return (
    <CardSlider>
      {trainers.map((trainer) => (
        <TrainerCard key={trainer.slug} trainer={trainer} compact />
      ))}
    </CardSlider>
  )
}
