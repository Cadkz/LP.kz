import { isSitemapSection, sectionSitemap } from '@/lib/sitemap'

/**
 * Карта одного раздела: /sitemap/pages.xml, /sitemap/courses.xml, /sitemap/trainers.xml,
 * /sitemap/news.xml. Строится из базы при каждом запросе: новые курсы и новости попадают сразу.
 */
export const dynamic = 'force-dynamic'

export async function GET(_request: Request, { params }: { params: Promise<{ section: string }> }) {
  const { section: file } = await params
  const section = file.replace(/\.xml$/, '')
  if (!file.endsWith('.xml') || !isSitemapSection(section))
    return new Response('Нет такой карты сайта', { status: 404 })
  return new Response(await sectionSitemap(section), {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  })
}
