import { ButtonLink } from '../Button/Button'
import { PageIntro } from '../PageIntro/PageIntro'
import { PageShell } from '../PageShell/PageShell'

/**
 * Раздел, который появится на следующих этапах (курсы, расписание, тренеры): честная заглушка
 * на тестовой копии, чтобы меню вело не на «страница не найдена».
 */
export function SoonView({ title, text }: { title: string; text: string }) {
  return (
    <PageShell>
      <PageIntro title={title} lead={text} />
      <ButtonLink href="/" variant="outline">
        На главную
      </ButtonLink>
    </PageShell>
  )
}
