import { safeHtml } from '@/domain/safeHtml.mjs'
import styles from './ArticleBody.module.css'

/** Текст новости или страницы из CMS. Разметка очищается от кода перед показом (safeHtml). */
export function ArticleBody({ html }: { html: string | null | undefined }) {
  const clean = safeHtml(html)
  if (!clean.trim()) return null
  return (
    // biome-ignore lint/security/noDangerouslySetInnerHtml: разметка из CMS, очищена safeHtml
    <div className={styles.body} dangerouslySetInnerHTML={{ __html: clean }} />
  )
}
