import type { Answers } from './answers'

/**
 * Черновик анкеты в браузере ученика: длинную анкету не жалко закрыть на середине. Хранилище
 * может быть недоступно (частный режим) — тогда просто без черновика.
 */
const key = (member: number) => `lp-survey-${member}`

export function readDraft(member: number): Partial<Answers> | null {
  try {
    const raw = window.localStorage.getItem(key(member))
    const value: unknown = raw ? JSON.parse(raw) : null
    return value && typeof value === 'object' ? (value as Partial<Answers>) : null
  } catch {
    return null
  }
}

export function saveDraft(member: number, answers: Answers | null) {
  try {
    if (answers) window.localStorage.setItem(key(member), JSON.stringify(answers))
    else window.localStorage.removeItem(key(member))
  } catch {
    // Без черновика: анкету всё равно можно отправить.
  }
}
