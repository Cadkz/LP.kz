import { ButtonLink } from '@/components/Button/Button'
import { HomeHero } from '@/components/HomeHero/HomeHero'
import { NewsGrid } from '@/components/NewsGrid/NewsGrid'
import { Section } from '@/components/Section/Section'
import { getNews } from '@/lib/news'

/** Главная (этап 0): первый экран и последние новости. Остальные блоки — этап 2. */
export default async function HomePage() {
  const news = await getNews(3)
  return (
    <main>
      <HomeHero />
      {news.length > 0 && (
        <Section
          title="Новости"
          action={
            <ButtonLink href="/news" variant="text">
              Все новости
            </ButtonLink>
          }
        >
          <NewsGrid items={news} />
        </Section>
      )}
    </main>
  )
}
