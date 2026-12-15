// @ts-check
// Аналитика (GROWTH 4, 14.12.2026): Яндекс Метрика, Google Analytics 4 и пиксель Meta. Номера
// счётчиков вписывают в админке; события сайта — одни и те же для всех трёх систем.

/** @typedef {'metrika' | 'ga4' | 'meta'} Counter */

const FORMAT = {
  metrika: /^\d{5,12}$/,
  ga4: /^G-[A-Z0-9]{4,20}$/,
  meta: /^\d{10,20}$/,
}

const HINT = {
  metrika: 'Только цифры номера счётчика, например 98765432',
  ga4: 'Идентификатор вида G-XXXXXXXXXX (Администратор → Потоки данных)',
  meta: 'Только цифры идентификатора пикселя, например 123456789012345',
}

/**
 * Номер счётчика из админки: без пробелов; пусто или неверный вид — ''.
 * @param {Counter} kind
 * @param {unknown} value
 */
export function counterId(kind, value) {
  const id = typeof value === 'string' ? value.replace(/\s+/g, '').toUpperCase() : ''
  return FORMAT[kind].test(id) ? id : ''
}

/**
 * Ошибка поля в админке; null — всё верно (или пусто).
 * @param {Counter} kind
 * @param {unknown} value
 */
export function analyticsProblem(kind, value) {
  const raw = typeof value === 'string' ? value.trim() : ''
  if (!raw) return null
  return counterId(kind, raw) ? null : HINT[kind]
}

/**
 * События сайта. Названия GA4 — стандартные (их понимают отчёты «Электронная торговля»), Meta —
 * стандартные события пикселя, Метрика — цели с теми же именами (создать в Метрике цели типа
 * «JavaScript-событие» с этими идентификаторами).
 */
export const EVENTS = /** @type {const} */ ({
  view_item: { meta: 'ViewContent', goal: 'view_course' },
  add_to_cart: { meta: 'AddToCart', goal: 'add_to_cart' },
  begin_checkout: { meta: 'InitiateCheckout', goal: 'begin_checkout' },
  place_order: { meta: 'Lead', goal: 'order' },
  purchase: { meta: 'Purchase', goal: 'purchase' },
  generate_lead: { meta: 'Lead', goal: 'lead' },
  program_download: { meta: 'Lead', goal: 'program_download' },
  // Поведение на странице (аудит 15.12.2026): у Meta есть стандартное событие только для связи.
  whatsapp_click: { meta: 'Contact', goal: 'whatsapp' },
  program_open: { meta: null, goal: 'program_open' },
  form_error: { meta: null, goal: 'form_error' },
})

/** @typedef {keyof typeof EVENTS} SiteEvent */
