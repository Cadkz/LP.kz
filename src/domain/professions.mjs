// @ts-check
// Выбор по профессии (аудит 25.12.2026, № 10): блок «Кем вы работаете?» на главной, каталог
// /courses?who=… и поиск. Профессия курса выводится из его названия, программы и темы, поэтому новый
// курс из таблицы попадает к своей профессии сам. Чистые функции — проверяет tests/professions.test.mjs.

import { normalizeSearch } from './courseSearch.mjs'

/**
 * @typedef {object} Profession
 * @property {string} slug     в адресе: /courses?who=konstruktor
 * @property {string} title    «Конструктор»
 * @property {string} forWhom  «Курсы для конструктора»
 * @property {string[]} words  как ещё называют профессию — для поиска
 * @property {RegExp} match    слова в названии курса
 * @property {RegExp} [not]    название, которое сюда не относится
 * @property {string[]} [topics] темы каталога (адрес), курсы которых подходят целиком
 */

/** @type {readonly Profession[]} */
export const PROFESSIONS = [
  {
    slug: 'arhitektor',
    title: 'Архитектор',
    forWhom: 'архитектора',
    words: ['архитектор', 'дизайнер интерьера', 'визуализатор'],
    match: /архитект|architect|интерьер|дизайн|визуализац|3ds|archicad|(?<![а-я])гап(?![а-я])/iu,
  },
  {
    slug: 'konstruktor',
    title: 'Конструктор',
    forWhom: 'конструктора',
    words: ['конструктор', 'расчётчик', 'инженер-конструктор'],
    match:
      /конструкци|конструктив|structur|steel|tekla|(?<![а-я])км(?![а-я])|(?<![а-я])кж(?![а-я])|обследовани/iu,
    not: /дорог/iu,
    topics: ['raschet-konstrukciy'],
  },
  {
    slug: 'inzhener-setey',
    title: 'Инженер сетей',
    forWhom: 'инженера сетей',
    words: [
      'инженер сетей',
      'инженер-проектировщик',
      'инженер ОВ и ВК',
      'сантехник',
      'электрик',
      'слаботочник',
      'проектировщик инженерных систем',
    ],
    match:
      /mep|(?<![а-я])ов(?![а-я])|(?<![а-я])вк(?![а-я])|(?<![а-я])эом(?![а-я])|(?<![а-я])опс(?![а-я])|(?<![а-я])скс(?![а-я])|электр|слаботоч|вентиляц|отоплен|кондиционир|пожаротуш|трубопровод|инженерн\S* (?:сет|раздел)|внешних сет|plant 3d|magicad/iu,
  },
  {
    slug: 'geodezist',
    title: 'Геодезист',
    forWhom: 'геодезиста и геолога',
    words: ['геодезист', 'геолог', 'изыскатель', 'топограф', 'маркшейдер'],
    match: /геодез|геолог|изыскани|горных пород|mapinfo|тектонич|обработка инженерно/iu,
  },
  {
    slug: 'genplan-i-dorogi',
    title: 'Генпланист, дорожник',
    forWhom: 'генпланиста и дорожника',
    words: ['генпланист', 'дорожник', 'проектировщик дорог', 'инженер генплана'],
    match: /генплан|генеральн\S* план|дорог|дорож|geonics|земельн/iu,
  },
  {
    slug: 'smetchik',
    title: 'Сметчик, инженер ПТО',
    forWhom: 'сметчика и инженера ПТО',
    words: ['сметчик', 'инженер ПТО', 'сметы'],
    match: /смет|(?<![а-я])пто(?![а-я])/iu,
    topics: ['smety-pto'],
  },
  {
    slug: 'bim-menedzher',
    title: 'BIM-менеджер',
    forWhom: 'BIM-менеджера и координатора',
    words: ['BIM-менеджер', 'BIM-координатор', 'БИМ', 'ГИП', 'ГАП'],
    match:
      /bim[\s-]*(?:менедж|manager|координ)|navisworks|dynamo|плагин|тимсо|(?<![а-я])гип(?![а-я])|совместн\S* работ/iu,
  },
  {
    slug: 'mashinostroitel',
    title: 'Машиностроитель',
    forWhom: 'инженера-машиностроителя',
    words: ['машиностроитель', 'инженер-механик', 'реверс-инжиниринг', '3D-печать'],
    match: /solidworks|inventor|fusion|geomagic|сканировани|механика/iu,
    topics: ['mashinostroenie'],
  },
  {
    slug: 'buhgalter',
    title: 'Бухгалтер',
    forWhom: 'бухгалтера',
    words: ['бухгалтер', 'кассир', 'экономист'],
    match: /(?<![а-я])1с(?![а-я])|бухгалт/iu,
    topics: ['1s-predpriyatie-8'],
  },
]

/**
 * Общие курсы программы, в названии которых профессии нет («AutoCAD. Основы работы»): подходят
 * всем, кто в этой программе работает. Ключ — адрес программы в каталоге.
 * @type {Record<string, string[]>}
 */
const GENERAL = {
  autocad: ['arhitektor', 'konstruktor', 'inzhener-setey', 'genplan-i-dorogi'],
  nanocad: ['arhitektor', 'konstruktor', 'inzhener-setey', 'genplan-i-dorogi'],
  'autodesk-revit': ['arhitektor', 'konstruktor', 'inzhener-setey'],
  'civil-3d': ['geodezist', 'genplan-i-dorogi'],
}

/**
 * Профессии курса: по названию или целой теме; профессии в названии нет — по программе. Курс может
 * подходить нескольким.
 * @param {{ title: string, topics: string[], software: string[] }} course темы и программы — адресами
 * @returns {string[]}
 */
export function courseProfessions({ title, topics, software }) {
  const own = PROFESSIONS.filter((item) => {
    if (item.topics?.some((slug) => topics.includes(slug))) return true
    return !item.not?.test(title) && item.match.test(title)
  }).map((item) => item.slug)
  return own.length ? own : [...new Set(software.flatMap((slug) => GENERAL[slug] ?? []))]
}

/** @param {string | null | undefined} slug */
export const professionBySlug = (slug) => PROFESSIONS.find((item) => item.slug === slug) ?? null

/** Слова профессий курса — в поиск. @param {string[]} slugs */
export const professionWords = (slugs) =>
  PROFESSIONS.filter((item) => slugs.includes(item.slug)).flatMap((item) => item.words)

/**
 * Профессия, которую назвали в поиске: «конструктор», «курсы для сметчика», «бим менеджер».
 * @param {string} query
 */
export function professionInQuery(query) {
  const text = normalizeSearch(query)
  if (text.length < 5) return null
  return (
    PROFESSIONS.find((item) =>
      item.words.some((name) => {
        const words = normalizeSearch(name)
        // Начали набирать («констру») или написали в другом падеже («конструктора»).
        return words.startsWith(text) || text.includes(words)
      }),
    ) ?? null
  )
}
