/** Событие, которым части сайта открывают чат с Лайни (кнопки «Спросить Лайни» в содержимом). */
export const OPEN_ASSISTANT_EVENT = 'laini:open'

/** Что передаётся с событием: вопрос, который сразу уходит Лайни (например, запрос из поиска). */
export type OpenAssistantDetail = { message?: string }

/**
 * Открыть чат с Лайни; message — сразу задать этот вопрос. false — консультанта на сайте нет
 * (выключен): тогда вызывающий показывает свою замену (заявку менеджеру).
 */
export function openAssistant(message?: string): boolean {
  if (document.documentElement.dataset.assistant !== 'on') return false
  window.dispatchEvent(
    new CustomEvent<OpenAssistantDetail>(OPEN_ASSISTANT_EVENT, { detail: { message } }),
  )
  return true
}

/** Консультант на сайте работает (кнопки «Спросить Лайни» без него не показываются). */
export function assistantOn() {
  return document.documentElement.dataset.assistant === 'on'
}

/** Событие, которым чат сообщает, что окно открылось или закрылось. */
export const ASSISTANT_STATE_EVENT = 'laini:state'

export type AssistantStateDetail = { open: boolean }

/** Окно чата сейчас открыто. */
export function assistantOpen() {
  return document.documentElement.dataset.assistantOpen === 'true'
}
