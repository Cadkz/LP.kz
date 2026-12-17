import type { Metadata } from 'next'
import { ButtonLink } from '@/components/Button/Button'
import { EmptyState } from '@/components/EmptyState/EmptyState'
import { PageIntro } from '@/components/PageIntro/PageIntro'
import { PageShell } from '@/components/PageShell/PageShell'
import { TrainerCard } from '@/components/TrainerCard/TrainerCard'
import { TrainerList } from '@/components/TrainerList/TrainerList'
import { pageMetadata } from '@/lib/seo'
import { getTrainers } from '@/lib/trainers'

export const metadata: Metadata = pageMetadata({
  title: 'Тренеры',
  description: 'Сертифицированные инструкторы учебного центра «Лайн-Практик»: опыт, курсы, резюме.',
  path: '/trainers',
})

/**
 * Тренеры учебного центра: поиск, фото, имя, опыт; по клику — резюме. На телефоне — две
 * колонки компактных карточек, первые 12 и «Показать ещё» (мобильный аудит 08.12.2026).
 */
export default async function TrainersPage() {
  const trainers = await getTrainers()
  return (
    <PageShell>
      <PageIntro
        title="Тренеры"
        lead="Практикующие инженеры и сертифицированные инструкторы Autodesk, ЛИРА, SCAD и 1С."
      />
      {trainers.length ? (
        <TrainerList
          names={trainers.map((t) =>
            [t.title, t.position, t.experience, t.teaches].filter(Boolean).join(' '),
          )}
          programs={trainers.map((t) => t.programs)}
        >
          {trainers.map((trainer) => (
            <TrainerCard key={trainer.slug} trainer={trainer} compact />
          ))}
        </TrainerList>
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
