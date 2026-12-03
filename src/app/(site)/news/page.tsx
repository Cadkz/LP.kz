import type { Metadata } from 'next'
import { NewsGrid } from '@/components/NewsGrid/NewsGrid'
import { PageIntro } from '@/components/PageIntro/PageIntro'
import { PageShell } from '@/components/PageShell/PageShell'
import { getNews } from '@/lib/news'

export const metadata: Metadata = {
  title: 'Новости',
  description: 'Новости и акции учебного центра «Лайн-Практик».',
  alternates: { canonical: '/news' },
}

export default async function NewsPage() {
  const news = await getNews()
  return (
    <PageShell>
      <PageIntro title="Новости" lead="Новости, акции и события учебного центра." />
      {news.length ? <NewsGrid items={news} /> : <p>Новостей пока нет.</p>}
    </PageShell>
  )
}
