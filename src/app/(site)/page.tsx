import type { Metadata } from 'next'
import { ButtonLink } from '@/components/Button/Button'
import { CardSlider } from '@/components/CardSlider/CardSlider'
import { CourseCard } from '@/components/CourseCard/CourseCard'
import { HomeCorporate } from '@/components/HomeCorporate/HomeCorporate'
import { HomeHero } from '@/components/HomeHero/HomeHero'
import { HomeProfessions } from '@/components/HomeProfessions/HomeProfessions'
import { HomePrograms } from '@/components/HomePrograms/HomePrograms'
import { HomeStats } from '@/components/HomeStats/HomeStats'
import { HomeTrainers } from '@/components/HomeTrainers/HomeTrainers'
import { JsonLd } from '@/components/JsonLd/JsonLd'
import { LaunchList } from '@/components/LaunchList/LaunchList'
import { NewsGrid } from '@/components/NewsGrid/NewsGrid'
import { ReviewList } from '@/components/ReviewList/ReviewList'
import { Section } from '@/components/Section/Section'
import { popularCourses } from '@/domain/homeCourses.mjs'
import { getCatalog, getLaunches } from '@/lib/catalog'
import { getClients } from '@/lib/companies'
import { getContacts, getSiteSettings } from '@/lib/contacts'
import { getDirections, getHomeBlocks } from '@/lib/homePage'
import { getHomeNews } from '@/lib/news'
import { countReviews } from '@/lib/reviews'
import { courseProfessionLinks, coursePrograms } from '@/lib/searchHints'
import { firstText, pageMetadata, SITE_NAME, siteUrl } from '@/lib/seo'
import { getTrainerPhotos } from '@/lib/trainers'

const HOME_TITLE = 'Лайн-Практик — курсы AutoCAD, Revit, ЛИРА, SCAD в Астане'
const HOME_DESCRIPTION =
  'Авторизованный учебный центр Autodesk в Астане: курсы AutoCAD, Revit, Civil 3D, ЛИРА, SCAD и 1С — с тренером, онлайн или очно. Сертификат по окончании.'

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
    ...(contacts.callPhone ? { telephone: contacts.callPhone.href.replace('tel:', '') } : {}),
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
 * На телефоне (мобильный аудит 08.12.2026): первый экран без картинки, 3 запуска вместо 5,
 * популярные курсы лентой, тренеры на бежевой полосе по две карточки, одна новость.
 *
 * Главная (порядок — арт-дирекшн 08.12.2026): первый экран, цифры центра, выбор по профессии (аудит 25.12.2026, № 10), по программе (аудит
 * 15.12.2026), направления обучения
 * (темы курсов), ближайшие запуски (на которые можно записаться), популярные курсы с открытой записью (сначала с галочкой «Популярный курс», затем остальные; без
 * курсов из «Ближайших запусков»), тренеры, обучение сотрудников, отзывы, новости. Блоки
 * «Обучение сотрудников», тренеры и отзывы — админка «Главная страница».
 */
export default async function HomePage() {
  const [news, launches, catalog, organization, blocks, contacts, photos, reviews, clients] =
    await Promise.all([
      getHomeNews(3),
      getLaunches({ course: { exists: true } }),
      getCatalog(),
      organizationJsonLd(),
      getHomeBlocks(),
      getContacts(),
      getTrainerPhotos(),
      countReviews(),
      getClients(),
    ])
  const directions = await getDirections(catalog)
  const upcoming = launches.filter((l) => l.course && l.state !== 'running').slice(0, 5)
  const programs = coursePrograms(catalog)
  const professions = courseProfessionLinks(catalog)
  const popular = popularCourses(
    catalog.courses,
    upcoming.map((launch) => launch.courseId),
  )
  return (
    <main>
      <JsonLd data={organization} />
      <HomeHero {...blocks.hero} directions={directions} reviews={reviews} />
      <HomeStats stats={blocks.stats} />
      {professions.length > 1 && (
        <Section title="Кем вы работаете?">
          <HomeProfessions professions={professions} total={catalog.courses.length} />
        </Section>
      )}
      {upcoming.length > 0 && (
        <Section
          title="Ближайшие запуски"
          action={
            <ButtonLink href="/schedule" variant="text">
              Всё расписание
            </ButtonLink>
          }
        >
          <LaunchList launches={upcoming} photos={photos} mobileLimit={3} zone />
        </Section>
      )}
      {programs.length > 1 && (
        <Section title="По какой программе хотите учиться?">
          <HomePrograms programs={programs} total={catalog.courses.length} />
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
          <CardSlider variant="courses">
            {popular.map((course) => (
              <CourseCard key={course.id} course={course} variant="strip" />
            ))}
          </CardSlider>
        </Section>
      )}
      {blocks.trainers.length > 0 && (
        <Section
          title="Учитесь у практиков"
          tone="sand"
          action={
            <ButtonLink href="/trainers" variant="text">
              Все тренеры
            </ButtonLink>
          }
        >
          <HomeTrainers trainers={blocks.trainers} />
        </Section>
      )}
      <HomeCorporate {...blocks.corporate} clients={clients} phone={contacts.callPhone} />
      {blocks.reviews.length > 0 && (
        <Section
          title="Что говорят выпускники"
          action={
            <ButtonLink href="/reviews" variant="text">
              Все отзывы
            </ButtonLink>
          }
        >
          <ReviewList reviews={blocks.reviews} showCourse reveal />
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
          <NewsGrid items={news} single />
        </Section>
      )}
    </main>
  )
}
