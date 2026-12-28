import type { ReactNode } from 'react'
import type { Page } from '../../../payload-types'
import { PageCta, type PageCtaData } from '../PageCta/PageCta'
import { PageIntro } from '../PageIntro/PageIntro'
import { PageShell } from '../PageShell/PageShell'
import { TextRows } from '../TextRows/TextRows'

/**
 * Текстовая страница из «Страниц сайта»: оферта, реквизиты, «Сертификация». В конце —
 * плашка с действием, если она задана (аудит навигации 14.12.2026).
 */
export function InfoPage({
  page,
  cta,
  actions,
  children,
}: {
  page: Page
  cta?: PageCtaData
  /** Кнопки под заголовком. */
  actions?: ReactNode
  /** Блок после текста, до плашки с действием (документы на «Сертификации»). */
  children?: ReactNode
}) {
  return (
    <PageShell>
      <PageIntro title={page.title} lead={page.lead} actions={actions} />
      <TextRows markup={page.body} />
      {children}
      {cta && <PageCta {...cta} />}
    </PageShell>
  )
}
