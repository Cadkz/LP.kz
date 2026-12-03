import { type NextRequest, NextResponse } from 'next/server'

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
 * Слеш в конце адреса убирается (/news/ → /news). Стандартная обработка Next.js выключена
 * (skipTrailingSlashRedirect): на этапе 7 здесь же встанут редиректы со старых адресов l-p.kz.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  if (pathname === '/admin' || pathname.startsWith('/admin/')) return adminGate(request)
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
    '/((?!_next/|api/|admin|fonts/|images/|icon\\.png|apple-icon\\.png|robots\\.txt).*)',
  ],
}
