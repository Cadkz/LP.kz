import type { Metadata } from 'next'
import { ButtonLink } from '@/components/Button/Button'
import { EmptyState } from '@/components/EmptyState/EmptyState'
import { NewsGrid } from '@/components/NewsGrid/NewsGrid'
import { PageIntro } from '@/components/PageIntro/PageIntro'
import { PageShell } from '@/components/PageShell/PageShell'
import { getNews } from '@/lib/news'
import { pageMetadata } from '@/lib/seo'

export const metadata: Metadata = pageMetadata({
  title: 'Новости',
  description:
    'Новости и акции учебного центра «Лайн-Практик» в Астане: новые курсы, скидки, семинары и события.',
  path: '/news',
})

export default async function NewsPage() {
  const news = await getNews()
  return (
    <PageShell>
      <PageIntro title="Новости" lead="Новости, акции и события учебного центра." />
      {news.length ? (
        <>
          <h2 className="visually-hidden">Все новости</h2>
          <NewsGrid items={news} />
        </>
      ) : (
        <EmptyState
          text="Новостей пока нет."
          actions={
            <ButtonLink href="/courses" size="sm">
              Каталог курсов
            </ButtonLink>
          }
        />
      )}
    </PageShell>
  )
}
