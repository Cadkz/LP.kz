import type { TrainerCardData } from '@/lib/trainers'
import { TrainerCard } from '../TrainerCard/TrainerCard'
import { TrainerSlider } from '../TrainerSlider/TrainerSlider'

/** Тренеры на главной лентой со стрелками (до 12, выбор — в админке «Главная страница»). */
export function HomeTrainers({ trainers }: { trainers: TrainerCardData[] }) {
  return (
    <TrainerSlider>
      {trainers.map((trainer, i) => (
        <TrainerCard key={trainer.slug} trainer={trainer} compact index={i + 1} />
      ))}
    </TrainerSlider>
  )
}
