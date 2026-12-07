import type { Metadata } from 'next'
import { PageShell } from '@/components/PageShell/PageShell'
import { SearchView } from '@/components/SearchView/SearchView'
import { readSearch } from '@/domain/courseSearch.mjs'
import { getSearchHints } from '@/lib/searchHints'
import { pageMetadata } from '@/lib/seo'
import { searchSite } from '@/lib/siteSearch'

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

/** Страница результатов — не для поисковиков: у каждого запроса свой адрес, это не контент. */
export const metadata: Metadata = {
  ...pageMetadata({
    title: 'Поиск',
    description: 'Поиск курсов, тренеров и новостей.',
    path: '/search',
  }),
  robots: { index: false, follow: true },
}

/** Результаты поиска по сайту: курсы, тренеры, новости (тот же поиск, что в шапке). */
export default async function SearchPage({ searchParams }: Props) {
  const query = readSearch((await searchParams).q) ?? ''
  const [result, hints] = await Promise.all([searchSite(query), getSearchHints()])
  return (
    <PageShell>
      <SearchView query={query} result={result} hints={hints} />
    </PageShell>
  )
}
