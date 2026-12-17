import { newsLead } from '@/domain/newsLead.mjs'
import type { CourseCard } from '@/lib/catalog'
import type { getNewsItem, NewsItem } from '@/lib/news'
import { BodyText } from '../BodyText/BodyText'
import { ButtonLink } from '../Button/Button'
import { NewsAside } from '../NewsAside/NewsAside'
import { NewsGrid } from '../NewsGrid/NewsGrid'
import { NewsHero } from '../NewsHero/NewsHero'
import { PageShell } from '../PageShell/PageShell'
import styles from './NewsView.module.css'

type Props = {
  item: NonNullable<Awaited<ReturnType<typeof getNewsItem>>>
  courses: CourseCard[]
  nearest: CourseCard[]
  /** Другие свежие новости под текстом. */
  more: NewsItem[]
}

/** Страница новости (18.12.2026): тёмное начало с обложкой, текст и курс рядом, другие новости. */
export function NewsView({ item, courses, nearest, more }: Props) {
  return (
    <PageShell band>
      <NewsHero item={item} lead={newsLead(item.excerpt, item.body)} />
      <div className={styles.columns}>
        <div className={styles.text}>
          <BodyText markup={item.body} />
        </div>
        <NewsAside courses={courses} nearest={nearest} />
      </div>
      {more.length > 0 && (
        <section className={styles.more} aria-labelledby="news-more">
          <div className={styles.head}>
            <h2 id="news-more" className={styles.title}>
              Другие новости
            </h2>
            <ButtonLink href="/news" variant="text">
              Все новости
            </ButtonLink>
          </div>
          <NewsGrid items={more} />
        </section>
      )}
    </PageShell>
  )
}
