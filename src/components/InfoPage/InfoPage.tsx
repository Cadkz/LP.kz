import type { Page } from '../../../payload-types'
import { BodyText } from '../BodyText/BodyText'
import { PageCta, type PageCtaData } from '../PageCta/PageCta'
import { PageIntro } from '../PageIntro/PageIntro'
import { PageShell } from '../PageShell/PageShell'

/**
 * Текстовая страница из «Страниц сайта»: «О центре», оферта, реквизиты, «Сертификация». В конце —
 * плашка с действием, если она задана (аудит навигации 14.12.2026).
 */
export function InfoPage({ page, cta }: { page: Page; cta?: PageCtaData }) {
  return (
    <PageShell>
      <PageIntro title={page.title} lead={page.lead} />
      <BodyText markup={page.body} />
      {cta && <PageCta {...cta} />}
    </PageShell>
  )
}
