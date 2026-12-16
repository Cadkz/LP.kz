import type { MetadataRoute } from 'next'
import { isProduction, siteUrl } from '@/lib/seo'

/**
 * Тестовая копия закрыта для поисковиков целиком. В рабочем режиме закрыты админка и API, а личный
 * кабинет — noindex в самой странице и заголовком (next.config.mjs), как оформление заказа;
 * оформление заказа и заявки не закрываем здесь — у них noindex в самой странице, и поисковик
 * должен его увидеть. Карта сайта — /sitemap.xml.
 */
export default function robots(): MetadataRoute.Robots {
  if (!isProduction()) return { rules: { userAgent: '*', disallow: '/' } }
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/api/'] },
    sitemap: `${siteUrl()}/sitemap.xml`,
    host: siteUrl(),
  }
}
