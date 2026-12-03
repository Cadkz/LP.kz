import type { MetadataRoute } from 'next'
import { isProduction, siteUrl } from '@/lib/seo'

/** Тестовая копия закрыта для поисковиков целиком. В рабочем режиме закрыты админка и API. */
export default function robots(): MetadataRoute.Robots {
  if (!isProduction()) return { rules: { userAgent: '*', disallow: '/' } }
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/api/'] },
    host: siteUrl(),
  }
}
