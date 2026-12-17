// Подключается к серверу сайта на стенде (NODE_OPTIONS=--import). Запросы сервера в интернет не
// выходят: страницы банка отдаёт подставной банк, всё остальное — ошибка «нет связи».

const outside = process.env.E2E_OUTSIDE_URL
const LOCAL = new Set(['localhost', '127.0.0.1', '[::1]'])
const BANK = new Set(['test-epay-oauth.epayment.kz', 'test-epay-api.epayment.kz'])
const realFetch = globalThis.fetch

globalThis.fetch = function standFetch(input, init) {
  const url = new URL(input instanceof Request ? input.url : String(input))
  if (LOCAL.has(url.hostname)) return realFetch(input, init)
  if (outside && BANK.has(url.hostname))
    return realFetch(`${outside}/bank${url.pathname}${url.search}`, init)
  return Promise.reject(new TypeError(`Стенд: запрос наружу закрыт — ${url.hostname}`))
}
