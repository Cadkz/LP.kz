import type { Metadata } from 'next'
import { preload } from 'react-dom'
import { Analytics } from '@/components/Analytics/Analytics'
import { CartProvider } from '@/components/CartProvider/CartProvider'
import { ClickTracker } from '@/components/ClickTracker/ClickTracker'
import { RevealObserver } from '@/components/RevealObserver/RevealObserver'
import { SiteFooter } from '@/components/SiteFooter/SiteFooter'
import { SiteHeader } from '@/components/SiteHeader/SiteHeader'
import { WhatsappFab } from '@/components/WhatsappFab/WhatsappFab'
import { EARLY_SUBMIT_SCRIPT } from '@/domain/earlySubmit.mjs'
import { THEME_INIT_SCRIPT } from '@/domain/siteTheme.mjs'
import { getContacts } from '@/lib/contacts'
import { isProduction, SHARE_IMAGE, SITE_NAME, siteUrl } from '@/lib/seo'
import '@/styles/fonts.css'
import '@/styles/tokens.css'
import '@/styles/base.css'

const DESCRIPTION =
  'Авторизованный учебный центр Autodesk в Астане: курсы AutoCAD, Revit и других программ для проектировщиков — очно и онлайн с тренером.'

/** Общие метаданные. На тестовой копии поисковикам закрыто всё (и заголовком в next.config.mjs). */
export function generateMetadata(): Metadata {
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: SITE_NAME, template: `%s — ${SITE_NAME}` },
    description: DESCRIPTION,
    openGraph: { siteName: SITE_NAME, locale: 'ru_RU', type: 'website', images: [SHARE_IMAGE] },
    twitter: { card: 'summary_large_image' },
    robots: isProduction() ? { index: true, follow: true } : { index: false, follow: false },
  }
}

// Кириллица обоих шрифтов нужна на первом экране (h1 — Comfortaa, текст — Golos Text), без
// предзагрузки браузер узнаёт о ней только из стилей.
const criticalFonts = [
  '/fonts/comfortaa-cyrillic-wght-normal.woff2',
  '/fonts/golos-text-cyrillic-wght-normal.woff2',
]

export default async function Layout({ children }: { children: React.ReactNode }) {
  for (const href of criticalFonts) {
    preload(href, { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' })
  }
  const contacts = await getContacts()
  return (
    <html lang="ru" suppressHydrationWarning>
      <head>
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: статический скрипт без данных посетителя, нужен до первого кадра, чтобы не мигала светлая тема */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: статический скрипт без данных посетителя, нужен раньше первой формы */}
        <script dangerouslySetInnerHTML={{ __html: EARLY_SUBMIT_SCRIPT }} />
      </head>
      <body>
        <a href="#content" className="skip-link">
          Перейти к содержанию
        </a>
        <CartProvider>
          <SiteHeader />
          <div id="content" tabIndex={-1} />
          {children}
          <SiteFooter />
        </CartProvider>
        {contacts.whatsappHref && <WhatsappFab href={contacts.whatsappHref} />}
        <RevealObserver />
        <Analytics />
        <ClickTracker />
      </body>
    </html>
  )
}
