import { withPayload } from '@payloadcms/next/withPayload'

// Тестовая копия не должна попадать в поиск: запрет индексации передаётся заголовком на все адреса,
// включая админку и API, и отдельно в robots.txt и мета-теге.
/** Файлы, которые читает pdfkit при сборке счёта. */
const PDF_FILES = [
  './src/assets/fonts/*.ttf',
  './src/assets/brand/*.png',
  './node_modules/pdfkit/js/data/**/*',
]

const noIndexHeaders = [{ key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' }]

export default withPayload({
  poweredByHeader: false,
  // Слеш в конце адреса обрабатывает src/proxy.ts: старые адреса l-p.kz заканчиваются слешем,
  // на этапе 7 они получат редиректы.
  skipTrailingSlashRedirect: true,
  // Счёт на оплату PDF (src/lib/invoicePdf.ts): pdfkit читает свои файлы с диска — не собирать его
  // в бандл, а брать из node_modules (как на cad.kz); шрифты TTF и логотип кладём в функции явно.
  // nodemailer (письма, src/lib/mail.ts) — тоже как есть из node_modules: он рассчитан на Node.
  serverExternalPackages: ['pdfkit', 'nodemailer'],
  outputFileTracingIncludes: {
    '/api/order': PDF_FILES,
    '/api/order/invoice': PDF_FILES,
    '/api/cart': PDF_FILES,
    '/api/course-program': [...PDF_FILES, './public/images/covers/**/*'],
  },
  images: {
    // 75 — как по умолчанию; 90 — обложки курсов: на 75 серые изометрические картинки на
    // тёмном фоне заметно мылятся (замечание владельца 04.12.2026).
    qualities: [75, 90],
    // Готовую картинку храним 31 день (по умолчанию — 4 часа): на тестовом сайте посетителей мало,
    // и почти каждый ждал, пока картинка пережмётся заново, — на месте обложки стоял тёмный
    // прямоугольник (аудит 15.12.2026). Меняем обложку — меняем и имя файла, иначе покажется старая.
    minimumCacheTTL: 2_678_400,
    // Меньше размеров — чаще попадание в готовую картинку.
    deviceSizes: [640, 828, 1200, 1920, 2560],
    imageSizes: [64, 128, 256, 384],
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
      { source: '/cabinet', headers: noIndexHeaders },
      { source: '/cabinet/:path*', headers: noIndexHeaders },
    ]
  },
})
