import { newsLead } from '@/domain/newsLead.mjs'
import type { getNewsItem, NewsItem } from '@/lib/news'
import { BodyText } from '../BodyText/BodyText'
import { NewsAside } from '../NewsAside/NewsAside'
import { NewsHero } from '../NewsHero/NewsHero'
import { PageShell } from '../PageShell/PageShell'
import styles from './NewsView.module.css'

type Props = {
  item: NonNullable<Awaited<ReturnType<typeof getNewsItem>>>
  /** Другие свежие новости — колонкой «Читайте также». */
  more: NewsItem[]
}

/**
 * Страница новости (18.12.2026, вечер — по образцу cad.kz): слева заголовок, обложка под ним и
 * текст; справа «Читайте также». Курсов рядом с новостью нет — о курсе пишут в самом тексте.
 */
export function NewsView({ item, more }: Props) {
  return (
    <PageShell>
      <div className={styles.columns}>
        <div className={styles.text}>
          <NewsHero item={item} lead={newsLead(item.excerpt, item.body)} />
          <div className={styles.body}>
            <BodyText markup={item.body} />
          </div>
        </div>
        <NewsAside items={more} />
      </div>
    </PageShell>
  )
}
