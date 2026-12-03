import type { Metadata } from 'next'
import { ButtonLink } from '@/components/Button/Button'
import { CardGrid } from '@/components/CardGrid/CardGrid'
import { CourseCard } from '@/components/CourseCard/CourseCard'
import { HomeHero } from '@/components/HomeHero/HomeHero'
import { JsonLd } from '@/components/JsonLd/JsonLd'
import { LaunchList } from '@/components/LaunchList/LaunchList'
import { NewsGrid } from '@/components/NewsGrid/NewsGrid'
import { Section } from '@/components/Section/Section'
import { getCatalog, getLaunches } from '@/lib/catalog'
import { getContacts, getSiteSettings } from '@/lib/contacts'
import { getNews } from '@/lib/news'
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
    ...(contacts.phones[0] ? { telephone: contacts.phones[0].label } : {}),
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
 * (галочка «Популярный курс» в админке; не отмечено ни одного — курсы с ближайшим стартом), новости.
 */
export default async function HomePage() {
  const [news, launches, catalog, organization] = await Promise.all([
    getNews(3),
    getLaunches({ course: { exists: true } }),
    getCatalog(),
    organizationJsonLd(),
  ])
  const upcoming = launches.filter((l) => l.course && l.state !== 'running').slice(0, 5)
  const featured = catalog.courses.filter((course) => course.featured)
  const popular = (featured.length ? featured : catalog.courses.filter((c) => c.next)).slice(0, 6)
  return (
    <main>
      <JsonLd data={organization} />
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
