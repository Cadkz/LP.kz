import { trainerCard } from '@/lib/trainers'
import type { Trainer } from '../../../payload-types'
import { CardGrid } from '../CardGrid/CardGrid'
import { CourseSection } from '../CourseSection/CourseSection'
import { TrainerCard } from '../TrainerCard/TrainerCard'

/** Тренеры курса карточками. */
export function CourseTrainers({ trainers }: { trainers: Trainer[] }) {
  if (!trainers.length) return null
  return (
    <CourseSection id="trainers" title={trainers.length > 1 ? 'Тренеры' : 'Тренер'}>
      <CardGrid>
        {trainers.map((trainer) => (
          <TrainerCard key={trainer.id} trainer={trainerCard(trainer)} row />
        ))}
      </CardGrid>
    </CourseSection>
  )
}
