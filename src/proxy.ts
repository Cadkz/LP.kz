import { type NextRequest, NextResponse } from 'next/server'
import { LEGACY_HEADER, LEGACY_ROUTE, legacyAddress } from './domain/legacyRoutes.mjs'

/**
 * Админка — только после входа (как на cad.kz): без входа любая ссылка на админку ведёт на
 * страницу входа, а после входа — туда, куда вела ссылка. Здесь — быстрая проверка, что есть
 * cookie входа; просроченный вход Payload проверяет сам.
 */
const ADMIN_OPEN =
  /^\/admin\/(login|logout|logout-inactivity|forgot|reset|create-first-user|verify)(\/|$)/

function adminGate(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  if (ADMIN_OPEN.test(pathname) || request.cookies.get('payload-token')?.value)
    return NextResponse.next()
  const login = new URL('/admin/login', request.url)
  login.searchParams.set('redirect', `${pathname}${search}`)
  return NextResponse.redirect(login, 307)
}

/**
 * Старые адреса l-p.kz (/courses/detail.php?ID=…, /about/news/…/ и т. п.) уходят как есть
 * обработчику старых адресов: он одним постоянным перенаправлением ведёт на страницу нового
 * сайта (src/app/legacy-address). У адресов нового сайта слеш в конце убирается (/news/ → /news),
 * стандартная обработка Next.js выключена (skipTrailingSlashRedirect).
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  if (pathname === '/admin' || pathname.startsWith('/admin/')) return adminGate(request)
  // Обработчик старых адресов открывается только отсюда.
  if (pathname === LEGACY_ROUTE || pathname.startsWith(`${LEGACY_ROUTE}/`))
    return new NextResponse('Страница не найдена', { status: 404 })
  if (legacyAddress(pathname, search)) {
    const headers = new Headers(request.headers)
    headers.set(LEGACY_HEADER, `${pathname}${search}`)
    return NextResponse.rewrite(new URL(LEGACY_ROUTE, request.url), { request: { headers } })
  }
  if (pathname.length > 1 && pathname.endsWith('/')) {
    const url = new URL(pathname.replace(/\/+$/, '') || '/', request.url)
    url.search = request.nextUrl.search
    return NextResponse.redirect(url, 308)
  }
  return NextResponse.next()
}

export const config = {
  matcher: [
    '/admin',
    '/admin/:path*',
    '/((?!_next/|api/|admin|fonts/|images/|icon\\.png|apple-icon\\.png|robots\\.txt|sitemap\\.xml|sitemap/).*)',
  ],
}
