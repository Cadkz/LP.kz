// @ts-check
// Поиск по сайту (шапка, первый экран главной, страница /search): курсы, тренеры, новости.
// Совпадение — как в каталоге (matchesSearch: все слова запроса, «ревит» = revit), порядок —
// сначала то, что начинается с запроса, затем где запрос есть целиком в названии, затем
// остальное в исходном порядке. Проверяет tests/siteSearch.test.mjs.

import { matchesSearch, normalizeSearch, queryForms } from './courseSearch.mjs'

/** Сколько строк каждого вида показывать в подсказках под полем. */
export const SUGGEST_LIMITS = /** @type {const} */ ({ courses: 6, trainers: 3, news: 3 })

/** Меньше двух букв — не ищем: слишком много совпадений. */
export const SUGGEST_MIN = 2

/**
 * Насколько название похоже на запрос: 0 — начинается с него, 1 — содержит целиком, 2 — слова
 * найдены по отдельности (или в названиях программ).
 * @param {string} query
 * @param {string} title
 */
function rank(query, title) {
  const t = normalizeSearch(title)
  const forms = queryForms(query)
  if (forms.some((q) => t.startsWith(q))) return 0
  if (forms.some((q) => t.includes(q))) return 1
  return 2
}

/**
 * Подходящие записи по порядку похожести; среди равных — исходный порядок.
 * @template {{ title: string; names: string[] }} T
 * @param {string} query
 * @param {T[]} items
 * @returns {T[]}
 */
export function rankSearch(query, items) {
  return items
    .map((item, index) => ({ item, index, score: rank(query, item.title) }))
    .filter(({ item }) => matchesSearch(query, [item.title, ...item.names]))
    .sort((a, b) => a.score - b.score || a.index - b.index)
    .map(({ item }) => item)
}
