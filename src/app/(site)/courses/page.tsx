import type { Metadata } from 'next'
import { ButtonLink } from '@/components/Button/Button'
import { CatalogFilter } from '@/components/CatalogFilter/CatalogFilter'
import { CatalogNav } from '@/components/CatalogNav/CatalogNav'
import { CatalogParts } from '@/components/CatalogParts/CatalogParts'
import { CatalogTopics } from '@/components/CatalogTopics/CatalogTopics'
import { EmptyState } from '@/components/EmptyState/EmptyState'
import { PageIntro } from '@/components/PageIntro/PageIntro'
import { PageShell } from '@/components/PageShell/PageShell'
import { SearchFixed } from '@/components/SearchFixed/SearchFixed'
import { readSearch } from '@/domain/courseSearch.mjs'
import { PROFESSIONS, professionBySlug } from '@/domain/professions.mjs'
import { professionSign, topicSign } from '@/domain/signNames.mjs'
import {
  type CatalogFilter as Filter,
  filterCourses,
  fixCourseQuery,
  getCatalog,
} from '@/lib/catalog'
import { pageMetadata } from '@/lib/seo'

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

const one = (value: string | string[] | undefined) =>
  typeof value === 'string' && /^[a-z0-9-]{1,90}$/.test(value) ? value : undefined

const CATALOG_DESCRIPTION =
  'Курсы для проектировщиков, инженеров и бухгалтеров: AutoCAD, Revit, Civil 3D, ЛИРА, SCAD, 1С — с тренером, онлайн или очно.'

/**
 * Каталог по одной теме, программе («Курсы Revit») или профессии («Курсы для архитектора») — своя страница в поиске со своим
 * адресом и заголовком: на такие ведут старые адреса l-p.kz (?th=, ?pr=). Остальные сочетания
 * фильтров — тот же каталог, для поиска это каталог целиком.
 */
function landing(catalog: Awaited<ReturnType<typeof getCatalog>>, filter: Filter) {
  const chosen = [filter.topic, filter.software, filter.who].filter(Boolean)
  if (chosen.length !== 1 || filter.level || filter.format || filter.q) return null
  if (filter.who) {
    const who = professionBySlug(filter.who)
    return who ? { title: `Курсы для ${who.forWhom}`, path: `/courses?who=${who.slug}` } : null
  }
  if (filter.topic) {
    const topic = catalog.topics.find((t) => t.slug === filter.topic)
    return topic
      ? { title: `Курсы по теме «${topic.title}»`, path: `/courses?topic=${topic.slug}` }
      : null
  }
  const program = catalog.software.find((s) => s.slug === filter.software)
  return program
    ? { title: `Курсы ${program.title}`, path: `/courses?software=${program.slug}` }
    : null
}

/** Знак профессии или направления над заголовком: тот же, что на плитке главной. */
function landingSign(catalog: Awaited<ReturnType<typeof getCatalog>>, filter: Filter) {
  if (filter.who && professionBySlug(filter.who)) return professionSign(filter.who)
  const topic = filter.topic && catalog.topics.find((t) => t.slug === filter.topic)
  return topic ? topicSign(topic.title) : undefined
}

function readFilter(params: Awaited<Props['searchParams']>): Filter {
  return {
    topic: one(params.topic),
    software: one(params.software),
    level: one(params.level),
    format: one(params.format),
    who: one(params.who),
    q: readSearch(params.q),
  }
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const page = landing(await getCatalog(), readFilter(await searchParams))
  if (!page)
    return pageMetadata({
      title: 'Каталог курсов',
      description: CATALOG_DESCRIPTION,
      path: '/courses',
    })
  return pageMetadata({
    title: page.title,
    description: `${page.title} в учебном центре «Лайн-Практик»: с тренером, онлайн или очно. Ближайшие даты, цены, запись на курс.`,
    path: page.path,
  })
}

/** Каталог курсов тремя частями с фильтром по теме, программе и формату; на телефоне — строки. */
export default async function CoursesPage({ searchParams }: Props) {
  const filter = readFilter(await searchParams)
  const catalog = await getCatalog()
  // «цена revit» ищет Revit, «автокат» — «автокад»; спрашивают только об условиях — ищем как написано.
  const { text, fixed } = filter.q
    ? fixCourseQuery(catalog, filter.q)
    : { text: undefined, fixed: null }
  const courses = filterCourses(catalog, { ...filter, q: text ?? filter.q })
  return (
    <PageShell>
      <PageIntro
        title={landing(catalog, filter)?.title ?? 'Каталог курсов'}
        sign={landingSign(catalog, filter)}
        lead="Группы с тренером, онлайн или очно. Нет удобных дат — оставьте заявку."
      />
      <CatalogTopics topics={catalog.topics} value={filter} />
      <CatalogFilter
        key={JSON.stringify(filter)}
        software={catalog.software}
        professions={PROFESSIONS.map(({ slug, title }) => ({ slug, title }))}
        value={filter}
        count={courses.length}
        parts={<CatalogNav courses={courses} />}
      />
      {fixed && courses.length > 0 && <SearchFixed query={fixed} />}
      {courses.length ? (
        <CatalogParts courses={courses} />
      ) : (
        <EmptyState
          text="Ничего не нашли. Измените слово, тему или формат. Или спросите нас: соберём группу либо подскажем похожий курс."
          actions={
            <>
              <ButtonLink href="/courses" size="sm">
                Все курсы
              </ButtonLink>
              <ButtonLink href="/request?kind=question" variant="outline" size="sm">
                Задать вопрос
              </ButtonLink>
            </>
          }
        />
      )}
    </PageShell>
  )
}
