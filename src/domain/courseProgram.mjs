// @ts-check
// Программа курса карточками (замечание владельца 04.12.2026: сплошной текст программы слишком
// длинный). Описание курса в админке не меняется: при выводе текст делится на вступление,
// программу (модули) и то, что после неё. Разметка перенесённых со старого сайта программ
// разная — правила сверены со всеми 117 курсами тестовой копии 04.12.2026:
// - модуль — «### 1. Введение», «### Модуль 2. …», «### День 3», «### 1-й день. …», а также
//   строка-абзац «День 2» / «Тема 3. …» (на старом сайте часть дней не была заголовком);
// - «### 1. 1 Демонстрация…», «Занятие 2.1» — подтемы модуля: становятся пунктами списка;
// - «### Программа курса», «### План курса», «### Содержание курса» внутри программы — лишние;
// - «### Создание проекта:» (с двоеточием) и длинные «заголовки»-предложения — абзацы модуля;
// - «## Программа курса» дважды — берётся последний, что до него — вступление.
// - группа без номера («### Точки») и сразу за ней пустые «### 1. …» — одна карточка с пунктами;
// - «### ПРОГРАММА КУРСА» в середине — всё до него вступление программы;
// - почти все модули пустые (каждая тема — свой заголовок) — `flat`: компактный нумерованный
//   список, редкое содержимое — мелким текстом под пунктом.
// - «Урок 2. (4 ак.часа)» — урок с часами: его темы «### 1. …» — пункты (18.12.2026);
// - заголовков модулей нет, но вся программа — один сквозной список «1. … 57. …» — он и есть
//   программа, компактным списком (18.12.2026).
// - дни и главы заголовком второго уровня («## День 1», «## 2. Трубопроводы») — тоже модули (25.12.2026);
// - разделы набраны обычной строкой — looseProgram.mjs (25.12.2026).
// Программы в тексте нет — null, страница показывает только «О курсе».

import { looseProgram } from './looseProgram.mjs'
import { calmCase } from './programTopics.mjs'

const H2 = /^##\s+(.+?)\s*$/
const H3 = /^###\s+(.+?)\s*$/
const LIST_ITEM = /^\s*(?:[-*]\s|\d+[.)]\s)/
const KIND = '(?:день|модуль|урок|занятие|тема|неделя|раздел|часть|блок)'
/** «День 1», «Модуль 2. Поверхности», «Тема 3. ОБЩИЕ…», «ДЕНЬ 4.», «День 10, 11, 12». */
const KIND_HEADING = new RegExp(`^${KIND}\\s*(\\d+)(?![.,]\\d)[^\\p{L}\\d]*(.*)$`, 'iu')
const MORE_NUMBERS = /^(?:и\s+)?\d[\d\s,и–-]*[.:]?$/iu
/** «1-й день. Выполнение расчёта». */
const NTH_DAY = new RegExp(`^(\\d+)\\s*-?\\s*й\\s+${KIND}[.:)]?\\s*(.*)$`, 'iu')
/** «1. Введение», «2) Сборки». */
const NUMBERED = /^(\d+)\s*[.)]\s*(?!\d)(.+)$/u
/** Подтема: «1. 1 Демонстрация», «2.3. Узлы», «Занятие 2.1». */
const SUB_TOPIC = new RegExp(`^(?:${KIND}\\s*)?\\d+\\s*\\.\\s*\\d+\\.?\\s*(.*)$`, 'iu')
/** Пустых модулей не меньше этой доли — программа компактным списком (Advance Steel: 86 из 94). */
const FLAT_SHARE = 0.6
/** Вместо названия урока — его длительность: «(4 ак.часа)». */
const HOURS_ONLY = /^(\d+)\s*(?:ак\.?\s*)?ч(?:ас(?:а|ов)?)?\.?\)?\.?$/iu
/** Сквозной список без заголовков считаем программой, если пунктов не меньше. */
const PLAIN_LIST_MIN = 8
const PROGRAM_WORDS =
  /^(?:программа( курса| обучения| семинара)?|план курса|(?:краткое )?содержание курса)[:.]?$/iu

/**
 * @typedef {{ number: number, title: string, subtitle: string | null, body: string, topics: number }} Module
 * @typedef {{ intro: string, title: string, lead: string, modules: Module[], outro: string, flat: boolean }} Program
 * @typedef {Module & { numbered: boolean, generic: boolean }} Draft
 */

const clean = (/** @type {string} */ text) => text.replace(/^\*\*(.*)\*\*$/u, '$1').trim()

/**
 * Заголовок модуля → номер и название; название «День 1» без смысла — пустое `rest`.
 * @param {string} text
 * @returns {{ number: number | null, title: string, generic: boolean }}
 */
function parseHeading(text) {
  const kind = KIND_HEADING.exec(text) ?? NTH_DAY.exec(text)
  if (kind) {
    const rest = (kind[2] ?? '').trim()
    const hours = HOURS_ONLY.exec(rest)
    if (hours) {
      const name = /^\p{L}+/u.exec(text)?.[0] ?? 'Урок'
      return {
        number: Number(kind[1]),
        title: `${name} ${kind[1]} (${hours[1]} ак. ч)`,
        generic: true,
      }
    }
    // «Раздел 2 и 3», «День 10, 11, 12» — несколько номеров, а не название.
    return rest && !MORE_NUMBERS.test(rest)
      ? { number: Number(kind[1]), title: rest, generic: false }
      : { number: Number(kind[1]), title: text.replace(/[.:]\s*$/u, ''), generic: true }
  }
  const numbered = NUMBERED.exec(text)
  if (numbered)
    return { number: Number(numbered[1]), title: (numbered[2] ?? '').trim(), generic: false }
  return { number: null, title: text, generic: false }
}

/** Строка-абзац, которая на деле — начало модуля («День 2», «Тема 3. …»). */
function plainModule(/** @type {string} */ line) {
  const text = clean(line)
  return text.length <= 120 && KIND_HEADING.test(text) && !SUB_TOPIC.test(text)
}

/**
 * Пустая строка между абзацем и списком: разметка сайта делит блоки пустыми строками, а на
 * старом сайте и после разбора («Создание проекта:» сразу перед пунктами) их нет.
 * @param {string[]} lines
 */
function separate(lines) {
  /** @type {string[]} */
  const out = []
  let previous = null
  for (const line of lines) {
    if (!line.trim()) {
      if (out.at(-1) !== '') out.push('')
      previous = null
      continue
    }
    const isList = LIST_ITEM.test(line)
    if (previous !== null && (previous !== isList || !isList)) out.push('')
    out.push(line)
    previous = isList
  }
  return out.join('\n').trim()
}

/**
 * @param {string[]} lines строки модуля без заголовка
 * @param {number} index
 * @param {string} heading
 * @returns {Draft}
 */
function toModule(lines, index, heading) {
  const parsed = parseHeading(heading)
  let body = separate(lines)
  let subtitle = null
  if (parsed.generic) {
    const first = lines.findIndex((line) => line.trim())
    const line = lines[first]?.trim() ?? ''
    if (line && !LIST_ITEM.test(line) && !line.startsWith('#') && line.length <= 120) {
      subtitle = clean(line).replace(/[:：]\s*$/u, '')
      body = separate(lines.slice(first + 1))
    }
  }
  return {
    numbered: parsed.number !== null,
    generic: parsed.generic,
    number: parsed.number ?? index + 1,
    title: parsed.title,
    subtitle,
    body,
    topics: lines.filter((line) => LIST_ITEM.test(line)).length,
  }
}

/**
 * Строка внутри программы: модуль, подтема (пункт списка), лишний заголовок или текст.
 * @param {string} line
 * @returns {{ kind: 'module', heading: string } | { kind: 'line', text: string } | { kind: 'skip' }}
 */
function classify(line) {
  const h3 = H3.exec(line)
  if (h3) {
    const text = clean(h3[1] ?? '')
    if (PROGRAM_WORDS.test(text)) return { kind: 'skip' }
    const sub = SUB_TOPIC.exec(text)
    if (sub) return sub[1]?.trim() ? { kind: 'line', text: `- ${sub[1].trim()}` } : { kind: 'skip' }
    const known = KIND_HEADING.test(text) || NTH_DAY.test(text) || NUMBERED.test(text)
    if (/[:：]$/u.test(text) || (!known && text.length > 100)) return { kind: 'line', text }
    return { kind: 'module', heading: text }
  }
  if (!LIST_ITEM.test(line) && plainModule(line)) return { kind: 'module', heading: clean(line) }
  const sub = !LIST_ITEM.test(line) && !line.startsWith('#') ? SUB_TOPIC.exec(clean(line)) : null
  if (sub && line.trim().length <= 160 && new RegExp(`^${KIND}`, 'iu').test(clean(line)))
    return { kind: 'line', text: `- ${clean(line)}` }
  return { kind: 'line', text: line }
}

/**
 * На старом сайте «Урок 1» иногда стоит над заголовком «Программа курса», а остальные уроки —
 * под ним: переносим его внутрь, иначе темы первого урока остаются без урока.
 * @param {string[]} lines
 */
function firstLessonInside(lines) {
  const heading = lines.findIndex((line) => /программ/iu.test(H2.exec(line)?.[1] ?? ''))
  if (heading < 1) return lines
  const before = lines.slice(0, heading).findLastIndex((line) => line.trim())
  const lesson = lines[before]
  if (!lesson || LIST_ITEM.test(lesson) || lesson.startsWith('#') || !plainModule(lesson))
    return lines
  return [...lines.slice(0, before), lines[heading] ?? '', '', lesson, ...lines.slice(heading + 1)]
}

/** «## День 1», «## 2. Трубопроводы» → «### …»: модули, а не блоки страницы. */
const demote = (/** @type {string} */ markup) =>
  markup.replace(/^##(?=\s+(?:\d+[.)]\s|(?:день|модуль|урок|тема)\s*\d))/gimu, '###')

/**
 * Один сквозной перечень, где часть пунктов набрана списком, а часть заголовком («1. …», «### 2. …»):
 * всё приводим к заголовкам. Номера должны идти подряд с единицы.
 */
function sameNumbers(/** @type {string} */ markup) {
  const numbers = [...markup.matchAll(/^(###\s+)?(\d+)[.)]\s+\S/gmu)]
  const headings = numbers.filter((match) => match[1]).length
  const inOrder = numbers.every((match, i) => Number(match[2]) === i + 1)
  if (numbers.length < PLAIN_LIST_MIN || !inOrder || !headings || headings === numbers.length)
    return markup
  return (
    markup
      .replace(/^(?=\d+[.)]\s+\S)/gmu, '### ')
      // Заголовок всего перечня («Список задач») над первым пунктом — не раздел.
      .replace(/^###\s+[^\d\s].*\n+(?=###\s+1[.)])/mu, '')
  )
}

/** Заголовок блока — один из двух, капс и точки старого сайта не нужны. */
function polish(/** @type {Program} */ program) {
  const generic = PROGRAM_WORDS.test(program.title)
  return {
    ...program,
    title: /семинар/iu.test(program.title)
      ? 'Программа семинара'
      : generic
        ? 'Программа курса'
        : calmCase(program.title),
    modules: program.modules.map((module) => ({
      ...module,
      title: calmCase(module.title).replace(/(?<!\.\p{L})[.:;]\s*$/u, ''),
      subtitle: module.subtitle && calmCase(module.subtitle),
    })),
  }
}

/**
 * @param {string | null | undefined} markup описание курса (разметка сайта)
 * @returns {Program | null}
 */
export function splitProgram(markup) {
  const text = sameNumbers(String(markup ?? '').replace(/\r\n?/g, '\n'))
  const plain = byHeadings(text)
  const demoted = byHeadings(demote(text))
  // «### 1.», «### 2.», а дальше «## 3.» — вся программа только во втором прочтении.
  const more = (demoted?.modules.length ?? 0) > (plain?.modules.length ?? 0)
  const program = (more ? demoted : plain) ?? looseProgram(text)
  return program && polish(program)
}

/**
 * @param {string} markup
 * @returns {Program | null}
 */
function byHeadings(markup) {
  const lines = firstLessonInside(markup.split('\n'))
  const programHeadings = lines.flatMap((line, i) =>
    /программ/iu.test(H2.exec(line)?.[1] ?? '') ? [i] : [],
  )
  let start = programHeadings.at(-1) ?? -1
  const title =
    start >= 0
      ? (H2.exec(lines[start] ?? '')?.[1] ?? '').replace(/[:.]\s*$/u, '') || 'Программа курса'
      : 'Программа курса'
  if (start < 0) {
    const first = lines.findIndex((line) => H3.test(line))
    if (first < 0) return null
    start = first - 1
  }
  const after = start + 1
  const nextH2 = lines.findIndex((line, i) => i > after && H2.test(line))
  const end = nextH2 < 0 ? lines.length : nextH2

  // «### ПРОГРАММА КУРСА» внутри: всё до него — текст перед модулями, как есть.
  let from = after
  for (let i = after; i < end; i += 1) {
    const h3 = H3.exec(lines[i] ?? '')
    if (h3 && PROGRAM_WORDS.test(clean(h3[1] ?? ''))) from = i + 1
  }
  /** @type {string[]} */
  const lead = lines.slice(after, from).filter((line) => {
    const h3 = H3.exec(line)
    return !h3 || !PROGRAM_WORDS.test(clean(h3[1] ?? ''))
  })
  /** @type {Draft[]} */
  const drafts = []
  /** @type {string | null} */
  let heading = null
  /** @type {string[]} */
  let body = []
  for (let i = from; i < end; i += 1) {
    const item = classify(lines[i] ?? '')
    if (item.kind === 'skip') continue
    if (item.kind === 'module') {
      if (heading !== null) drafts.push(toModule(body, drafts.length, heading))
      heading = item.heading
      body = []
    } else if (heading === null) lead.push(item.text)
    else body.push(item.text)
  }
  if (heading !== null) drafts.push(toModule(body, drafts.length, heading))
  const modules = renumber(groupEmpty(nestDays(drafts)), drafts)
  if (modules.length < 2) return plainList(lines, start, title, programHeadings)
  // Первый «## Программа курса» из двух (цели курса и т. п.) — во вступлении без заголовка.
  const intro = lines.slice(0, Math.max(0, start)).filter((line, i) => !programHeadings.includes(i))
  return {
    intro: intro.join('\n').trim(),
    title,
    lead: lead.join('\n').trim(),
    modules,
    outro: lines.slice(end).join('\n').trim(),
    flat: modules.filter((module) => !module.body).length >= modules.length * FLAT_SHARE,
  }
}

/**
 * Программа одним сквозным списком «1. … 2. …» без заголовков: каждый пункт — тема. Номера должны
 * идти подряд с единицы, иначе это перечисления внутри текста — тогда показываем текст целиком.
 * @param {string[]} lines
 * @param {number} start строка «## Программа курса» (или -1)
 * @param {string} title
 * @param {number[]} programHeadings
 * @returns {Program | null}
 */
function plainList(lines, start, title, programHeadings) {
  const items = lines.flatMap((line, i) => {
    const match = /^(\d+)[.)]\s+(.+?)\s*$/u.exec(line)
    return match ? [{ i, number: Number(match[1]), title: (match[2] ?? '').trim() }] : []
  })
  if (items.length < PLAIN_LIST_MIN || items.some((item, n) => item.number !== n + 1)) return null
  const first = items[0]?.i ?? 0
  const last = items.at(-1)?.i ?? 0
  const inside = lines.slice(first, last).filter((line) => line.trim())
  if (first < start || inside.length !== items.length - 1) return null
  const notProgram = (/** @type {string} */ line) => {
    const h3 = H3.exec(line)
    return !h3 || !PROGRAM_WORDS.test(clean(h3[1] ?? ''))
  }
  return {
    intro: lines
      .slice(0, Math.max(0, start))
      .filter((_, i) => !programHeadings.includes(i))
      .join('\n')
      .trim(),
    title,
    lead: lines
      .slice(Math.max(0, start + 1), first)
      .filter(notProgram)
      .join('\n')
      .trim(),
    modules: items.map((item) => ({
      number: item.number,
      title: item.title,
      subtitle: null,
      body: '',
      topics: 0,
    })),
    outro: lines
      .slice(last + 1)
      .join('\n')
      .trim(),
    flat: true,
  }
}

/**
 * Программа по дням: заголовки между «### День 3» и «### День 4» — содержимое дня 3, а не отдельные
 * модули (замечание владельца 15.12.2026: «День 4» пустой строкой, а его темы — соседней с тем же
 * номером). Пустой день: следующий заголовок без номера или с номером дня («### 4. Освещение») —
 * его название, нумерованные темы — пункты. Нумерованный заголовок после дня с текстом — по-прежнему
 * отдельный модуль («День 2», «### 3. Вентиляция»).
 * @param {Draft[]} drafts
 * @returns {Draft[]}
 */
function nestDays(drafts) {
  if (drafts.filter((draft) => draft.generic).length < 2) return drafts
  /** @type {Draft[]} */
  const out = []
  /** @type {Draft | null} */
  let day = null
  // День начался с нумерованных тем: следующие темы с номером — тоже его.
  let listing = false
  for (const draft of drafts) {
    if (draft.generic) {
      day = { ...draft }
      listing = false
      out.push(day)
      continue
    }
    const empty = day !== null && !day.body && !day.subtitle
    const named = !draft.numbered || (draft.number === day?.number && Boolean(draft.body))
    if (day && empty && named) {
      day.subtitle = draft.title.replace(/[:：]\s*$/u, '')
      day.body = draft.body
      day.topics = draft.topics
      listing = !draft.body
    } else if (day && (empty || listing || !draft.numbered)) {
      const heading = draft.body ? `${draft.title.replace(/[.:：]\s*$/u, '')}:` : `- ${draft.title}`
      day.body = separate([...day.body.split('\n'), heading, ...draft.body.split('\n')])
      day.topics += draft.body ? draft.topics : 1
      if (draft.numbered) listing = true
    } else {
      day = null
      out.push(draft)
    }
  }
  return out
}

/**
 * Пустые «### 1. …» сразу за группой без номера и без текста («### Точки») — пункты этой группы.
 * @param {Draft[]} drafts
 * @returns {Module[]}
 */
function groupEmpty(drafts) {
  /** @type {Module[]} */
  const modules = []
  /** @type {Module | null} */
  let group = null
  for (const { numbered, generic: _generic, ...module } of drafts) {
    if (!numbered && !module.body) {
      group = { ...module, number: modules.length + 1 }
      modules.push(group)
      continue
    }
    if (group && numbered && !module.body) {
      group.body = `${group.body}${group.body ? '\n' : ''}- ${module.title}`
      group.topics += 1
      continue
    }
    group = null
    modules.push({ ...module, number: numbered ? module.number : modules.length + 1 })
  }
  return modules
}

/**
 * Номера из описания повторяются или идут назад (заголовки-разделы без номера вперемешку с
 * главами, 4 курса) — нумеруем подряд. У «День 4» номер — часть названия, такие не трогаем.
 * @param {Module[]} modules
 * @param {Draft[]} drafts
 */
function renumber(modules, drafts) {
  const ascending = modules.every(
    (module, i) => i === 0 || module.number > (modules[i - 1]?.number ?? 0),
  )
  if (ascending || drafts.some((draft) => draft.generic)) return modules
  return modules.map((module, i) => ({ ...module, number: i + 1 }))
}

/** «12 тем», «1 тема», «3 темы». */
export function topicsLabel(/** @type {number} */ count) {
  const mod10 = count % 10
  const mod100 = count % 100
  const word =
    mod10 === 1 && mod100 !== 11
      ? 'тема'
      : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)
        ? 'темы'
        : 'тем'
  return `${count} ${word}`
}
