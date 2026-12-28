// @ts-check
// Поиск по сайту (шапка, первый экран главной, страница /search): курсы, тренеры, новости.
// Совпадение — как в каталоге (matchesSearch: все слова запроса, «ревит» = revit). Порядок (аудит
// 28.12.2026, № 28): сначала нашлось в самом названии, а не только в программе или профессии; среди них —
// курсы с открытой записью, потом резерв, потом без даты; дальше — что начинается с запроса, что содержит
// его целиком, остальное в исходном порядке. Проверяет tests/siteSearch.test.mjs.

import { matchesSearch, queryForms, searchText } from './courseSearch.mjs'

/** Сколько строк каждого вида показывать в подсказках под полем. */
export const SUGGEST_LIMITS = /** @type {const} */ ({ courses: 6, trainers: 3, news: 3 })

/** Меньше двух букв — не ищем: слишком много совпадений. */
export const SUGGEST_MIN = 2

/**
 * Насколько название похоже на запрос: 0 — это оно и есть, 1 — начинается с запроса, 2 — содержит
 * целиком, 3 — слова найдены по отдельности (или в названиях программ).
 * @param {string[]} forms запрос и он же с латинскими именами программ
 * @param {string} title
 */
function closeness(forms, title) {
  const t = searchText(title)
  if (forms.includes(t)) return 0
  if (forms.some((q) => t.startsWith(q))) return 1
  return forms.some((q) => t.includes(q)) ? 2 : 3
}

/** Куда можно записаться, то выше: открытая запись, резерв, без даты. У тренеров и новостей — без разницы. */
const place = (/** @type {string | null | undefined} */ state) =>
  state === 'sale' ? 0 : state ? 1 : 2

/**
 * Подходящие записи по порядку похожести; среди равных — исходный порядок.
 * @template {{ title: string; names: string[]; own?: string[]; state?: string | null; shortTitle?: string }} T
 * @param {string} query
 * @param {T[]} items own — слова, равные названию (уровень курса); state — ближайшая группа
 * @returns {T[]}
 */
export function rankSearch(query, items) {
  const forms = queryForms(query)
  return items
    .map((item, index) => {
      const own = [item.title, ...(item.own ?? [])]
      return {
        item,
        index,
        far: matchesSearch(query, own) ? 0 : 1,
        place: place(item.state),
        // Полное название начинается с «Онлайн курс «…», короткое — сразу с программы.
        score: Math.min(
          ...[item.title, item.shortTitle ?? item.title].map((t) => closeness(forms, t)),
        ),
      }
    })
    .filter(({ item }) => matchesSearch(query, [item.title, ...(item.own ?? []), ...item.names]))
    .sort((a, b) => a.far - b.far || a.place - b.place || a.score - b.score || a.index - b.index)
    .map(({ item }) => item)
}
