import type { Metadata } from 'next'
import { CardGrid } from '@/components/CardGrid/CardGrid'
import { CatalogFilter } from '@/components/CatalogFilter/CatalogFilter'
import { CourseCard } from '@/components/CourseCard/CourseCard'
import { PageIntro } from '@/components/PageIntro/PageIntro'
import { PageShell } from '@/components/PageShell/PageShell'
import { filterCourses, getCatalog } from '@/lib/catalog'
import { pageMetadata } from '@/lib/seo'

export const metadata: Metadata = pageMetadata({
  title: 'Каталог курсов',
  description:
    'Курсы для проектировщиков, инженеров и бухгалтеров: AutoCAD, Revit, Civil 3D, ЛИРА, SCAD, 1С — очно в Астане и онлайн в Zoom.',
  path: '/courses',
})

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

const one = (value: string | string[] | undefined) =>
  typeof value === 'string' && /^[a-z0-9-]{1,90}$/.test(value) ? value : undefined

/** Каталог курсов с фильтром по теме, программе и формату. */
export default async function CoursesPage({ searchParams }: Props) {
  const params = await searchParams
  const filter = {
    topic: one(params.topic),
    software: one(params.software),
    format: one(params.format),
  }
  const catalog = await getCatalog()
  const courses = filterCourses(catalog, filter)
  return (
    <PageShell>
      <PageIntro
        title="Каталог курсов"
        lead="Очно в Астане и онлайн в Zoom с тренером. Нет удобных дат — соберём корпоративную группу от 5 человек."
      />
      <CatalogFilter
        topics={catalog.topics}
        software={catalog.software}
        value={filter}
        count={courses.length}
      />
      {courses.length ? (
        <CardGrid>
          {courses.map((course) => (
            <CourseCard key={course.id} course={course} />
          ))}
        </CardGrid>
      ) : (
        <p>По этому фильтру курсов нет — попробуйте другую тему или формат.</p>
      )}
    </PageShell>
  )
}
