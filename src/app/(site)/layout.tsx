import type { Metadata } from 'next'
import { preload } from 'react-dom'
import { SiteFooter } from '@/components/SiteFooter/SiteFooter'
import { SiteHeader } from '@/components/SiteHeader/SiteHeader'
import { WhatsappFab } from '@/components/WhatsappFab/WhatsappFab'
import { THEME_INIT_SCRIPT } from '@/domain/siteTheme.mjs'
import { getContacts } from '@/lib/contacts'
import { isProduction, SITE_NAME, siteUrl } from '@/lib/seo'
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
    openGraph: { siteName: SITE_NAME, locale: 'ru_RU', type: 'website' },
    robots: isProduction() ? { index: true, follow: true } : { index: false, follow: false },
  }
}

// Шрифт текста Golos Text: кириллица и латиница нужны на первом экране, без предзагрузки
// браузер узнаёт о них только из стилей. Заголовки — системная Tahoma, грузить нечего.
const criticalFonts = [
  '/fonts/golos-text-cyrillic-wght-normal.woff2',
  '/fonts/golos-text-latin-wght-normal.woff2',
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
      </head>
      <body>
        <SiteHeader />
        {children}
        <SiteFooter />
        {contacts.whatsappHref && <WhatsappFab href={contacts.whatsappHref} />}
      </body>
    </html>
  )
}
