import { sitemapIndex } from '@/lib/sitemap'

/**
 * Оглавление карты сайта по разделам (sitemapindex). Адрес тот же, что у старого l-p.kz: его знают
 * Search Console, Вебмастер и robots.txt. Карты разделов — src/app/sitemap/[section].
 */
export const dynamic = 'force-dynamic'

export function GET() {
  return new Response(sitemapIndex(), {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  })
}
