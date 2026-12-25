import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { CenterDocuments } from '@/components/CenterDocuments/CenterDocuments'
import { InfoPage } from '@/components/InfoPage/InfoPage'
import { getExamPage } from '@/lib/catalog'
import { getPage } from '@/lib/pages'
import { bodyIntro, firstText, pageMetadata } from '@/lib/seo'

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPage('certification')
  if (!page) return {}
  return pageMetadata({
    seo: page.seo,
    title: page.title,
    description: firstText(page.lead, bodyIntro(page.body)),
    path: '/certification',
  })
}

/**
 * «Сертификация Autodesk ACP и ACE» (08.12.2026, вместо поддомена certification.l-p.kz) —
 * страница с кодом certification в «Страницах сайта». Это не курс: в каталог не кладём. В конце —
 * кнопка вопроса об экзамене (аудит навигации 14.12.2026: раньше были только ссылки в тексте).
 * Ваучер на экзамен раньше лежал среди курсов (аудит 25.12.2026, № 20) — теперь ссылка отсюда.
 */
export default async function CertificationPage() {
  const [page, exam] = await Promise.all([getPage('certification'), getExamPage()])
  if (!page) notFound()
  return (
    <InfoPage
      page={page}
      cta={{
        title: 'Узнайте условия экзамена',
        text: 'Подскажем, какой экзамен подходит, сколько стоит в Казахстане и какой курс пройти перед ним.',
        links: [
          { label: 'Задать вопрос', href: '/request?kind=question' },
          ...(exam ? [{ label: 'Ваучер на экзамен ACP', href: exam }] : []),
          { label: 'Курсы для подготовки', href: '/courses' },
        ],
      }}
    >
      {/* Картинки документов (владелец 18.12.2026: на странице сертификации их не было). */}
      <CenterDocuments />
    </InfoPage>
  )
}
