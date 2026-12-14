import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { InfoPage } from '@/components/InfoPage/InfoPage'
import { getPage } from '@/lib/pages'
import { bodyIntro, firstText, pageMetadata } from '@/lib/seo'

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPage('about')
  if (!page) return {}
  return pageMetadata({
    seo: page.seo,
    title: page.title,
    description: firstText(page.lead, bodyIntro(page.body)),
    path: '/about',
  })
}

/** «О центре» — страница с кодом about в «Страницах сайта»; в конце — каталог, отзывы и заявка. */
export default async function AboutPage() {
  const page = await getPage('about')
  if (!page) notFound()
  return (
    <InfoPage
      page={page}
      cta={{
        title: 'Подберём курс под вашу задачу',
        text: 'Курсы с тренером очно в Астане и онлайн в Zoom, сертификат по окончании. Для компании от 5 человек соберём отдельную группу.',
        links: [
          { label: 'Выбрать курс', href: '/courses' },
          { label: 'Отзывы и документы', href: '/reviews' },
          { label: 'Обучение сотрудников', href: '/request?kind=corporate' },
        ],
      }}
    />
  )
}
