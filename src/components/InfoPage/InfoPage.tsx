import type { Page } from '../../../payload-types'
import { BodyText } from '../BodyText/BodyText'
import { PageIntro } from '../PageIntro/PageIntro'
import { PageShell } from '../PageShell/PageShell'

/** Текстовая страница из «Страниц сайта»: «О центре», оферта, реквизиты. */
export function InfoPage({ page }: { page: Page }) {
  return (
    <PageShell>
      <PageIntro title={page.title} lead={page.lead} />
      <BodyText markup={page.body} />
    </PageShell>
  )
}
