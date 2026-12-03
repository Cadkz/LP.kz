import { withPayload } from '@payloadcms/next/withPayload'

// Тестовая копия не должна попадать в поиск: запрет индексации передаётся заголовком на все адреса,
// включая админку и API, и отдельно в robots.txt и мета-теге.
const noIndexHeaders = [{ key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' }]

export default withPayload({
  poweredByHeader: false,
  // Слеш в конце адреса обрабатывает src/proxy.ts: старые адреса l-p.kz заканчиваются слешем,
  // на этапе 7 они получат редиректы.
  skipTrailingSlashRedirect: true,
  images: {
    remotePatterns: [
      // Картинки CMS при хранении в Vercel Blob.
      { protocol: 'https', hostname: '*.public.blob.vercel-storage.com' },
      // Фото тренеров и обложки новостей со старого сайта — пока картинки не переехали в «Медиа».
      { protocol: 'https', hostname: 'l-p.kz' },
    ],
  },
  // Тестовая копия закрыта для поисковиков целиком. В рабочем режиме — админка: robots.txt
  // запрещает обход, но не индексацию; заголовок noindex убирает её из выдачи.
  async headers() {
    if (process.env.APP_MODE === 'demo') return [{ source: '/:path*', headers: noIndexHeaders }]
    return [
      { source: '/admin', headers: noIndexHeaders },
      { source: '/admin/:path*', headers: noIndexHeaders },
    ]
  },
})
