import { QUICK_ACTIONS } from './assistant.mjs'

/**
 * Тема диалога Лайни для списка «Диалоги» в админке (как на cad.kz: по одним датам
 * не понять, о чём разговор). Берётся первый вопрос клиента без приветствия; если клиент начал
 * с кнопки («Хочу узнать стоимость»), к названию кнопки добавляется его следующее сообщение.
 */

const MAX = 100

const GREETING =
  /^(здравствуйте|здраствуйте|здравствуй|привет|добрый\s+(день|вечер)|доброе\s+утро|доброго\s+времени\s+суток|салем|сәлем|сәлеметсіз\s+бе|салеметсиз\s+бе|hello|hi|good\s+(morning|afternoon|evening))[\s!.,)]*/i

/** Сообщение одной строкой без лишних пробелов и приветствия в начале. */
function clean(/** @type {string} */ text) {
  return text.replace(/\s+/g, ' ').trim().replace(GREETING, '').trim()
}

/** Не длиннее MAX знаков, обрезка по слову с «…». */
function shorten(/** @type {string} */ text) {
  if (text.length <= MAX) return text
  const cut = text.slice(0, MAX - 1)
  const space = cut.lastIndexOf(' ')
  return `${(space > MAX / 2 ? cut.slice(0, space) : cut).replace(/[\s,.;:–—-]+$/, '')}…`
}

/**
 * @param {unknown} snapshot  Снимок разговора (messages: { role, content }[]).
 * @returns {{ topic: string, questions: number }}
 */
export function conversationTopic(snapshot) {
  const raw =
    snapshot && typeof snapshot === 'object' && 'messages' in snapshot ? snapshot.messages : null
  const messages = Array.isArray(raw) ? raw : []
  /** @type {string[]} */
  const asked = messages
    .filter((m) => m && typeof m === 'object' && m.role === 'user' && typeof m.content === 'string')
    .map((m) => m.content)
  const questions = asked.length
  /** @type {string | null} */
  let button = null
  for (const text of asked) {
    const action = QUICK_ACTIONS.find((item) => item.text === text.trim())
    if (action) {
      button ??= action.label
      continue
    }
    const question = clean(text)
    if (!question) continue
    return { topic: shorten(button ? `${button}: ${question}` : question), questions }
  }
  if (button) return { topic: button, questions }
  return {
    topic: questions ? 'Только приветствие' : 'Клиент открыл чат, но ничего не спросил',
    questions,
  }
}
