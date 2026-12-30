import type { Metadata } from 'next'
import { ButtonLink } from '@/components/Button/Button'
import { EmptyState } from '@/components/EmptyState/EmptyState'
import { NewsGrid } from '@/components/NewsGrid/NewsGrid'
import { NewsLead } from '@/components/NewsLead/NewsLead'
import { PageIntro } from '@/components/PageIntro/PageIntro'
import { PageShell } from '@/components/PageShell/PageShell'
import { plural } from '@/domain/homeStats.mjs'
import { getNewsPage, NEWS_FIRST, NEWS_STEP } from '@/lib/news'
import { pageMetadata } from '@/lib/seo'
import styles from './page.module.css'

export const metadata: Metadata = pageMetadata({
  title: 'Новости',
  description:
    'Новости и акции учебного центра «Лайн-Практик» в Астане: новые курсы, скидки, семинары и события.',
  path: '/news',
})

/** Больше за один раз не показываем, даже если так написано в адресе. */
const MAX = 500

type Props = { searchParams: Promise<{ show?: string | string[] }> }

/**
 * «Новости» (18.12.2026): свежая — полосой (30.12.2026), остальные карточками, «Показать ещё» до самой старой
 * (раньше список обрывался на 24-й).
 */
export default async function NewsPage({ searchParams }: Props) {
  const asked = Number((await searchParams).show)
  const show = Number.isInteger(asked) ? Math.min(Math.max(asked, NEWS_FIRST), MAX) : NEWS_FIRST
  const { items, total } = await getNewsPage(show)
  const [first, ...others] = items
  const rest = total - items.length
  return (
    <PageShell>
      <PageIntro title="Новости" lead="Новости, акции и события учебного центра." />
      {first ? (
        <>
          <h2 className="visually-hidden">Все новости</h2>
          <NewsLead item={first} />
          <NewsGrid items={others} />
          {rest > 0 && (
            <p className={styles.more}>
              <ButtonLink
                href={`/news?show=${items.length + NEWS_STEP}`}
                variant="outline"
                scroll={false}
              >
                Показать ещё {Math.min(rest, NEWS_STEP)}
              </ButtonLink>
              <span className={styles.note}>
                {items.length} из {total} {plural(total, 'новости', 'новостей', 'новостей')}
              </span>
            </p>
          )}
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
