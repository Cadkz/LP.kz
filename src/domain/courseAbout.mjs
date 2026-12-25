// @ts-check
// «Подробнее о курсе» без повторов и обрывков старого сайта (аудит 25.12.2026, № 25). Описание в
// админке не меняется: лишнее убирается при показе. Правила сверены с описаниями всех 115 курсов
// тестовой копии 25.12.2026. Убираем:
// - «Для кого» и «Вы научитесь» — только если у курса заполнены такие же блоки выше на странице;
// - длительность — она уже в фактах под названием;
// - обрывки: «Задать вопрос», «Программа курса.», «Тематический план», заголовки без текста под ними.
// Требования к слушателям, материалы, цель курса, условия курсов в записи остаются.

const LIST_ITEM = /^\s*(?:[-*•✓]\s*|\d+[.)]\s)/u
const HEADING = /^#{2,4}\s+/

/** Строка без разметки: заголовок, ссылка, жирный. */
const plain = (/** @type {string} */ line) =>
  line
    .replace(HEADING, '')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\*\*/g, '')
    .trim()

/** Обрывки, которые на странице курса ничего не значат. */
const SCRAP =
  /^(?:задать вопрос|программа(?: курса| обучения| семинара)?|(?:краткое )?содержание курса|план курса|итоговое задание|уточняется)[.:…]*$/iu

const PLAN = /^тематический план[.:]?$/iu

const DURATION = /^продолжительность (?:курса|обучения|семинара)/iu
/** «Программа курса рассчитана на 40 ак. часов» — тоже длительность. */
const PROGRAM_HOURS = /^программа курса (?:рассчитана )?(?:на )?\d+ ?ак/iu
const HOURS = /^\d+\s*(?:академических|ак\.?)\s*час/iu

const ROLE =
  /специалист|инженер|проектировщ|архитект|разработчик|пользовател|студент|конструктор|руководител|геодезист|художник|тех, кто/iu
/** «Для кого подходит курс:», «Категория слушателей:» — вводная строка, люди перечислены дальше. */
const AUDIENCE_LEAD =
  /^(?:(?:для кого|кому) (?:подходит|подойд[её]т|предназначен|этот)|категори[яи] слушателей|курсы? (?:предназначен\S*|подходит|рассчитан\S*)(?: для| на)?(?: следующих категорий)?(?: специалистов)?)[^:]*:$/iu
/** То же одной фразой: «Курс предназначен для разработчиков…», «Категория слушателей – …». */
const AUDIENCE_PHRASE =
  /^(?:категори[яи] слушателей\s*[–—:-]|для кого(?: этот)?(?: курс)?\s*:\s*(?=\S)|(?:этот |базовый |расширенный )?курсы?\s+(?:(?:предназначен\S*|рассчитан\S*|подход\S*|подойд\S*|полезен|ориентирован\S*)(?:\s+как)?(?:\s+(?:для|на))?|для)\s*:?\s)/iu

/** «Вы научитесь:», «По окончании курса слушатель будет уметь:». */
const SKILLS_LEAD =
  /(?:научитесь|научится|научатся|освоите|(?:будете|будет) уметь|сможете|слушатель будет|в процессе обучения)[^.:]*:?$/iu

/**
 * @typedef {{ lines: string[], gap: boolean, kind: 'heading' | 'list' | 'text' }} Block
 *   gap — перед блоком была пустая строка
 */

/** @param {string} markup @returns {Block[]} */
function toBlocks(markup) {
  /** @type {Block[]} */
  const blocks = []
  let gap = false
  for (const line of markup.split('\n')) {
    if (!line.trim()) {
      gap = true
      continue
    }
    const kind = HEADING.test(line) ? 'heading' : LIST_ITEM.test(line) ? 'list' : 'text'
    const last = blocks.at(-1)
    // Список одним блоком — и когда пункты «✓ …» стоят отдельными абзацами.
    if (last && kind === 'list' && last.kind === 'list') last.lines.push(...(gap ? [''] : []), line)
    // Таблица и абзац из нескольких строк не разрываются.
    else if (last && kind === 'text' && last.kind === 'text' && !gap) last.lines.push(line)
    else blocks.push({ lines: [line], gap, kind })
    gap = false
  }
  return blocks
}

const textOf = (/** @type {Block | undefined} */ block) => plain(block?.lines[0] ?? '')

/**
 * Сколько блоков после вводной строки относится к ней: список; без списка — подряд идущие строки
 * перечисления («специалистов САПР;»), последняя из них — с точкой или без знака.
 * @param {Block[]} blocks @param {number} from
 */
function enumeration(blocks, from) {
  if (blocks[from]?.kind === 'list') return 1
  let count = 0
  while (blocks[from + count]?.kind === 'text' && /;$/.test(textOf(blocks[from + count])))
    count += 1
  if (count > 0) return blocks[from + count]?.kind === 'text' ? count + 1 : count
  return 0
}

/** Заголовки «### 1. …» сразу за «Вы научитесь:» — на старом сайте так набраны пункты списка. */
function numberedHeadings(/** @type {Block[]} */ blocks, /** @type {number} */ from) {
  let count = 0
  while (/^\d+[.)]\s/.test(textOf(blocks[from + count]))) count += 1
  return count
}

/**
 * @param {string} markup вступление курса (разметка сайта)
 * @param {{ audience: boolean, skills: boolean, duration: boolean }} shown что уже есть на странице
 * @returns {string} пусто — показывать нечего
 */
export function cleanAbout(markup, shown) {
  const blocks = toBlocks(markup)
  /** @type {Block[]} */
  const kept = []
  for (let i = 0; i < blocks.length; i += 1) {
    const block = blocks[i]
    if (!block) continue
    const text = textOf(block)
    const single = block.lines.length === 1 && block.kind !== 'list'
    if (single && SCRAP.test(text)) continue
    if (single && PLAN.test(text)) {
      if (blocks[i + 1]?.kind === 'list') i += 1
      continue
    }
    if (shown.duration && single && (DURATION.test(text) || PROGRAM_HOURS.test(text))) {
      if (/:$/.test(text) && HOURS.test(textOf(blocks[i + 1]))) i += 1
      continue
    }
    if (shown.audience && single && AUDIENCE_LEAD.test(text)) {
      const count = enumeration(blocks, i + 1)
      // «Категория слушателей:» и один абзац с перечислением людей.
      i += count || (ROLE.test(textOf(blocks[i + 1])) ? 1 : 0)
      continue
    }
    if (shown.audience && single && AUDIENCE_PHRASE.test(text) && ROLE.test(text.slice(0, 90))) {
      // Повторяет «Для кого» только первая фраза: «…для пользователей 1С. Курс построен на примерах…».
      const rest = (block.lines[0] ?? '').split(/(?<=[.!?])\s+(?=[А-ЯЁA-Z])/u).slice(1)
      if (rest.length) kept.push({ ...block, kind: 'text', lines: [rest.join(' ')] })
      continue
    }
    if (shown.skills && single && text.length < 90 && SKILLS_LEAD.test(text)) {
      const count = enumeration(blocks, i + 1) || numberedHeadings(blocks, i + 1)
      if (count > 0) {
        i += count
        continue
      }
    }
    kept.push(block)
  }
  return withoutLoose(kept)
    .map((block, i) => `${i === 0 ? '' : block.gap ? '\n\n' : '\n'}${block.lines.join('\n')}`)
    .join('')
}

/**
 * Заголовок или строка с двоеточием, под которыми ничего не осталось, — обрывок. Заголовок-фраза после
 * вводной строки («Требования к слушателям:» → «### Базовые знания AutoCAD») — её текст, а не заголовок.
 * @param {Block[]} blocks
 */
function withoutLoose(blocks) {
  /** @type {Block[]} */
  const out = []
  for (let i = blocks.length - 1; i >= 0; i -= 1) {
    const block = blocks[i]
    if (!block) continue
    const next = out[0]
    const text = textOf(block)
    const single = block.lines.length === 1
    const bare = !next || next.kind === 'heading'
    // «### 2. Овладеть методами…» — пункт перечисления, набранный заголовком: показываем строкой.
    if (block.kind === 'heading' && /^\d+[.)]\s/.test(text)) {
      out.unshift({ ...block, kind: 'text', lines: [text] })
      continue
    }
    if (block.kind === 'heading' && bare) {
      const answer = /:$/.test(textOf(blocks[i - 1])) || /предоставля|требу/iu.test(text)
      if (answer) out.unshift({ ...block, kind: 'text', lines: [text] })
      continue
    }
    if (block.kind === 'text' && single && /:$/.test(text) && bare) continue
    out.unshift(block)
  }
  return out
}
