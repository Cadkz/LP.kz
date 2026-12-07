import type { Metadata } from 'next'
import { ButtonLink } from '@/components/Button/Button'
import { CardGrid } from '@/components/CardGrid/CardGrid'
import { CourseCard } from '@/components/CourseCard/CourseCard'
import { type HeroTone, HomeHero } from '@/components/HomeHero/HomeHero'
import { JsonLd } from '@/components/JsonLd/JsonLd'
import { LaunchList } from '@/components/LaunchList/LaunchList'
import { NewsGrid } from '@/components/NewsGrid/NewsGrid'
import { Section } from '@/components/Section/Section'
import { popularCourses } from '@/domain/homeCourses.mjs'
import { getCatalog, getLaunches } from '@/lib/catalog'
import { getContacts, getSiteSettings } from '@/lib/contacts'
import { getNews } from '@/lib/news'
import { getSearchHints } from '@/lib/searchHints'
import { firstText, pageMetadata, SITE_NAME, siteUrl } from '@/lib/seo'

const HOME_TITLE = 'Лайн-Практик — курсы AutoCAD, Revit, ЛИРА, SCAD в Астане'
const HOME_DESCRIPTION =
  'Авторизованный учебный центр Autodesk в Астане: курсы AutoCAD, Revit, Civil 3D, ЛИРА, SCAD и 1С — очно и онлайн с тренером, с сертификатом.'

/** Главная в поиске: «Главная страница — для поисковиков» в «Контакты и подвал», иначе текст выше. */
export async function generateMetadata(): Promise<Metadata> {
  const seo = (await getSiteSettings()).homeSeo
  const metadata = pageMetadata({
    title: SITE_NAME,
    description: firstText(seo?.description, HOME_DESCRIPTION),
    path: '/',
  })
  const title = firstText(seo?.title, HOME_TITLE) ?? HOME_TITLE
  return { ...metadata, title: { absolute: title }, openGraph: { ...metadata.openGraph, title } }
}

/** Учебный центр для поисковиков (schema.org): название, адрес, телефоны, соцсети. */
async function organizationJsonLd() {
  const contacts = await getContacts()
  const base = siteUrl()
  return {
    '@context': 'https://schema.org',
    '@type': 'EducationalOrganization',
    name: SITE_NAME,
    alternateName: 'Лайн-Практик',
    url: base,
    logo: `${base}/images/brand/lp-logo-red.png`,
    ...(contacts.callPhone ? { telephone: contacts.callPhone.label } : {}),
    ...(contacts.email ? { email: contacts.email } : {}),
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Астана',
      addressCountry: 'KZ',
      ...(contacts.address ? { streetAddress: contacts.address.replace(/\s+/g, ' ').trim() } : {}),
    },
    ...(contacts.socials.length ? { sameAs: contacts.socials.map((social) => social.url) } : {}),
  }
}

/**
 * Главная: первый экран, ближайшие запуски (на которые можно записаться), популярные курсы
 * (сначала с галочкой «Популярный курс», затем остальные; без курсов из «Ближайших запусков»), новости.
 */
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

/**
 * Варианты первого экрана на сравнение (дизайн-аудит 07.12.2026, временно): ?hero=light —
 * светлый, ?title=lg — крупный заголовок. Когда владелец выберет, параметры убрать.
 */
function heroVariant(params: Awaited<Props['searchParams']>) {
  const tone: HeroTone = params.hero === 'light' ? 'light' : 'dark'
  return { tone, bigTitle: params.title === 'lg' }
}

export default async function HomePage({ searchParams }: Props) {
  const variant = heroVariant(await searchParams)
  const [news, launches, catalog, organization, hints] = await Promise.all([
    getNews(3),
    getLaunches({ course: { exists: true } }),
    getCatalog(),
    organizationJsonLd(),
    getSearchHints(),
  ])
  const upcoming = launches.filter((l) => l.course && l.state !== 'running').slice(0, 5)
  const popular = popularCourses(
    catalog.courses,
    upcoming.map((launch) => launch.courseId),
  )
  return (
    <main>
      <JsonLd data={organization} />
      <HomeHero
        {...variant}
        hints={hints}
        next={upcoming.find((launch) => launch.state === 'sale') ?? upcoming[0] ?? null}
      />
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
