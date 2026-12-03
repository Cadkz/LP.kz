import { LEGACY_HEADER, legacyAddress } from '@/domain/legacyRoutes.mjs'
import { resolveLegacy } from '@/lib/legacy'
import { cms } from '@/lib/payload'

/**
 * Старые адреса l-p.kz: src/proxy.ts отправляет сюда старый адрес (в заголовке LEGACY_HEADER),
 * а отсюда — одно постоянное перенаправление (301) на страницу нового сайта. Поисковики переносят
 * на новый адрес позиции старого. Напрямую этот адрес не открывается (proxy отвечает 404).
 */
export async function GET(request: Request) {
  const original = request.headers.get(LEGACY_HEADER) ?? ''
  const url = new URL(original || '/', request.url)
  const address = original ? legacyAddress(url.pathname, url.search) : null
  if (!address) return new Response('Страница не найдена', { status: 404 })
  let target = address.fallback
  try {
    target = (await resolveLegacy(await cms(), address, url.search)).target
  } catch (error) {
    // База недоступна — всё равно ведём на общую страницу, но временно: позже найдём точную.
    console.error('Старый адрес:', original, error)
    return Response.redirect(new URL(target, request.url), 302)
  }
  return new Response(null, {
    status: 301,
    headers: {
      Location: new URL(target, request.url).toString(),
      // Час в кеше браузера: правка в «Перенаправлениях» доходит до посетителей быстро. Общий кеш
      // Vercel не нужен: у всех старых адресов один внутренний адрес обработчика.
      'Cache-Control': 'private, max-age=3600',
    },
  })
}
