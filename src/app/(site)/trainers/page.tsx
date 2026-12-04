import type { Metadata } from 'next'
import { ButtonLink } from '@/components/Button/Button'
import { CardGrid } from '@/components/CardGrid/CardGrid'
import { EmptyState } from '@/components/EmptyState/EmptyState'
import { PageIntro } from '@/components/PageIntro/PageIntro'
import { PageShell } from '@/components/PageShell/PageShell'
import { TrainerCard } from '@/components/TrainerCard/TrainerCard'
import { pageMetadata } from '@/lib/seo'
import { getTrainers } from '@/lib/trainers'

export const metadata: Metadata = pageMetadata({
  title: 'Тренеры',
  description: 'Сертифицированные инструкторы учебного центра «Лайн-Практик»: опыт, курсы, резюме.',
  path: '/trainers',
})

/** Тренеры учебного центра: фото, имя, должность; по клику — резюме. */
export default async function TrainersPage() {
  const trainers = await getTrainers()
  return (
    <PageShell>
      <PageIntro
        title="Тренеры"
        lead="Практикующие инженеры и сертифицированные инструкторы Autodesk, ЛИРА, SCAD и 1С."
      />
      {trainers.length ? (
        <CardGrid>
          {trainers.map((trainer) => (
            <TrainerCard key={trainer.slug} trainer={trainer} />
          ))}
        </CardGrid>
      ) : (
        <EmptyState
          text="Список тренеров скоро появится."
          actions={
            <ButtonLink href="/courses" size="sm">
              Каталог курсов
            </ButtonLink>
          }
        />
      )}
    </PageShell>
  )
}
