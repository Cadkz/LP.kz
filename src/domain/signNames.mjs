// @ts-check
// Какая фирменная пиктограмма у профессии, направления, навыка и темы новости (30.12.2026). Рисунки —
// src/components/graphics/signs.tsx. Одна и та же работа — один и тот же знак на всём сайте: у
// «Сметчика» и у «Смет и ПТО» — ведомость. Проверяет tests/signNames.test.mjs.

/** @typedef {import('../components/graphics/signs').SignName} SignName */

/** Профессия — по адресу из professions.mjs. @type {Record<string, SignName>} */
const PROFESSION = {
  arhitektor: 'plan',
  konstruktor: 'frame',
  'inzhener-setey': 'pipes',
  geodezist: 'survey',
  'genplan-i-dorogi': 'road',
  smetchik: 'bill',
  'bim-menedzher': 'layers',
  mashinostroitel: 'part',
  buhgalter: 'ledger',
}

/** Направление — по названию: темы заводят в админке, адрес у них может быть любым. @type {[SignName, RegExp][]} */
const TOPIC = [
  ['layers', /bim|бим/iu],
  ['ledger', /1с(?![а-я])|бухгалт/iu],
  ['bill', /смет|пто(?![а-я])/iu],
  ['beam', /расч[её]т|конструкц/iu],
  ['road', /изыскан|генплан|дорог/iu],
  ['part', /машиностро/iu],
  ['pipes', /инженерн\S* сет/iu],
  ['plan', /архитект/iu],
  ['sheet', /график|проектир|сапр/iu],
]

/** Навык — вид из skillIcon.mjs. @type {Record<import('./skillIcon.mjs').SkillIcon, SignName>} */
export const SKILL_SIGNS = {
  calc: 'beam',
  check: 'clash',
  doc: 'sheet',
  draw: 'plan',
  idea: 'modules',
  layers: 'frame',
  map: 'road',
  model: 'solid',
  money: 'bill',
  network: 'pipes',
  picture: 'render',
  ruler: 'ruler',
  settings: 'params',
  share: 'shared',
  table: 'ledger',
}

/** Тема новости — из newsTopic.mjs. @type {Record<string, SignName>} */
const NEWS = {
  Акция: 'coupon',
  Статья: 'sheet',
  Семинар: 'shared',
  Сертификация: 'certificate',
  'О центре': 'plan',
  Курс: 'solid',
}

/** Новая профессия без своего знака — общий «Модули». @param {string} slug @returns {SignName} */
export const professionSign = (slug) => PROFESSION[slug] ?? 'modules'

/** @param {string} title @returns {SignName} */
export const topicSign = (title) => TOPIC.find(([, match]) => match.test(title))?.[0] ?? 'modules'

/** @param {string} topic @returns {SignName} */
export const newsSign = (topic) => NEWS[topic] ?? 'modules'
