import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ButtonLink } from '@/components/Button/Button'
import { CenterDocuments } from '@/components/CenterDocuments/CenterDocuments'
import { CertificateScene } from '@/components/graphics/CertificateScene'
import { InfoPage } from '@/components/InfoPage/InfoPage'
import { getExamPage } from '@/lib/catalog'
import { getPage } from '@/lib/pages'
import { bodyIntro, firstText, pageMetadata } from '@/lib/seo'

/** Цены центр ещё не прислал — кнопка ведёт к вопросу о ней (аудит 25.12.2026, № 36). */
const PRICE_QUESTION = '/request?kind=question&topic=exam'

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
 * и на первом экране (№ 36) — кнопка вопроса о цене экзамена (аудит навигации 14.12.2026: раньше были только ссылки в тексте).
 * Ваучер на экзамен раньше лежал среди курсов (аудит 25.12.2026, № 20) — теперь ссылка отсюда.
 */
export default async function CertificationPage() {
  const [page, exam] = await Promise.all([getPage('certification'), getExamPage()])
  if (!page) notFound()
  return (
    <InfoPage
      page={page}
      scene={<CertificateScene />}
      actions={
        <>
          <ButtonLink href={PRICE_QUESTION}>Узнать цену экзамена</ButtonLink>
          <ButtonLink href="/courses" variant="outline">
            Курсы для подготовки
          </ButtonLink>
        </>
      }
      cta={{
        title: 'Поможем с экзаменом',
        text: 'Подскажем, какой экзамен вам подходит, сколько он стоит и какой курс пройти перед ним.',
        links: [
          { label: 'Узнать цену экзамена', href: PRICE_QUESTION },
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
