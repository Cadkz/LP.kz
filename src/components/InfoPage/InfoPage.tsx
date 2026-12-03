import type { Page } from '../../../payload-types'
import { ArticleBody } from '../ArticleBody/ArticleBody'
import { PageIntro } from '../PageIntro/PageIntro'
import { PageShell } from '../PageShell/PageShell'

/** Текстовая страница из «Страниц сайта»: «О центре», оферта, реквизиты. */
export function InfoPage({ page }: { page: Page }) {
  return (
    <PageShell>
      <PageIntro title={page.title} lead={page.lead} />
      <ArticleBody html={page.body} />
    </PageShell>
  )
}
