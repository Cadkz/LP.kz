import { ButtonLink } from '@/components/Button/Button'
import { CardGrid } from '@/components/CardGrid/CardGrid'
import { CourseCard } from '@/components/CourseCard/CourseCard'
import { HomeHero } from '@/components/HomeHero/HomeHero'
import { LaunchList } from '@/components/LaunchList/LaunchList'
import { NewsGrid } from '@/components/NewsGrid/NewsGrid'
import { Section } from '@/components/Section/Section'
import { getCatalog, getLaunches } from '@/lib/catalog'
import { getNews } from '@/lib/news'

/**
 * Главная: первый экран, ближайшие запуски (на которые можно записаться), популярные курсы
 * (галочка «Популярный курс» в админке; не отмечено ни одного — курсы с ближайшим стартом), новости.
 */
export default async function HomePage() {
  const [news, launches, catalog] = await Promise.all([
    getNews(3),
    getLaunches({ course: { exists: true } }),
    getCatalog(),
  ])
  const upcoming = launches.filter((l) => l.course && l.state !== 'running').slice(0, 5)
  const featured = catalog.courses.filter((course) => course.featured)
  const popular = (featured.length ? featured : catalog.courses.filter((c) => c.next)).slice(0, 6)
  return (
    <main>
      <HomeHero />
      {upcoming.length > 0 && (
        <Section
          title="Ближайшие запуски"
          action={
            <ButtonLink href="/schedule" variant="text">
              Всё расписание
            </ButtonLink>
          }
        >
          <LaunchList launches={upcoming} />
        </Section>
      )}
      {popular.length > 0 && (
        <Section
          title="Популярные курсы"
          action={
            <ButtonLink href="/courses" variant="text">
              Все курсы
            </ButtonLink>
          }
        >
          <CardGrid>
            {popular.map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </CardGrid>
        </Section>
      )}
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
