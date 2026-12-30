import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { AboutView } from '@/components/AboutView/AboutView'
import { getClients } from '@/lib/companies'
import { getContacts } from '@/lib/contacts'
import { getHomeBlocks } from '@/lib/homePage'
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

/** «О центре» — страница с кодом about в «Страницах сайта»; цифры и тренеры — как на главной. */
export default async function AboutPage() {
  const [page, blocks, contacts, clients] = await Promise.all([
    getPage('about'),
    getHomeBlocks(),
    getContacts(),
    getClients(),
  ])
  if (!page) notFound()
  return (
    <AboutView
      page={page}
      stats={blocks.stats}
      trainers={blocks.trainers}
      contacts={contacts}
      clients={clients}
      cta={{
        title: 'Подберём курс под вашу задачу',
        text: 'Курсы с тренером, онлайн или очно. Сертификат по окончании. Для компании от 5 человек соберём отдельную группу.',
        links: [
          { label: 'Выбрать курс', href: '/courses' },
          { label: 'Обучение сотрудников', href: '/companies' },
        ],
      }}
    />
  )
}
