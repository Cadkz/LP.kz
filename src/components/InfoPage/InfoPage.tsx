import type { ReactNode } from 'react'
import type { Page } from '../../../payload-types'
import { PageCta, type PageCtaData } from '../PageCta/PageCta'
import { PageIntro } from '../PageIntro/PageIntro'
import { PageShell } from '../PageShell/PageShell'
import { TextRows } from '../TextRows/TextRows'
import styles from './InfoPage.module.css'

/**
 * Текстовая страница из «Страниц сайта»: оферта, реквизиты, «Сертификация». В конце —
 * плашка с действием, если она задана (аудит навигации 14.12.2026).
 */
export function InfoPage({
  page,
  cta,
  actions,
  scene,
  children,
}: {
  page: Page
  cta?: PageCtaData
  /** Кнопки под заголовком. */
  actions?: ReactNode
  /** Иллюстрация справа от заголовка (от 960 px; на телефоне — под кнопками). */
  scene?: ReactNode
  /** Блок после текста, до плашки с действием (документы на «Сертификации»). */
  children?: ReactNode
}) {
  return (
    <PageShell>
      {scene ? (
        <div className={styles.hero}>
          <PageIntro title={page.title} lead={page.lead} actions={actions} />
          <div className={styles.scene}>{scene}</div>
        </div>
      ) : (
        <PageIntro title={page.title} lead={page.lead} actions={actions} />
      )}
      <TextRows markup={page.body} />
      {children}
      {cta && <PageCta {...cta} />}
    </PageShell>
  )
}
