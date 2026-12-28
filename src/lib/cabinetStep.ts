'use client'

import { CODE_PAUSE_MS, CODE_TTL_MS } from '@/domain/cabinetCode.mjs'

const KEY = 'lp.cabinet.code'

export type CodeStep = { purpose: 'signup' | 'reset'; email: string; at: number }

/**
 * Код отправили, а страница обновилась (на телефоне — ушли в почту и вернулись): помним шаг и почту в
 * этой вкладке, пока код действует, — 10 минут (аудит 28.12.2026, № 35). Сам код и пароль не храним.
 */
export function readCodeStep(): CodeStep | null {
  try {
    const step = JSON.parse(sessionStorage.getItem(KEY) || 'null') as Partial<CodeStep> | null
    if (!step || typeof step.email !== 'string' || typeof step.at !== 'number') return null
    if (step.purpose !== 'signup' && step.purpose !== 'reset') return null
    if (Date.now() - step.at >= CODE_TTL_MS) return null
    return { purpose: step.purpose, email: step.email, at: step.at }
  } catch {
    return null
  }
}

export function saveCodeStep(step: Omit<CodeStep, 'at'>) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ ...step, at: Date.now() }))
  } catch {
    // Хранилище закрыто: шаг помнит только сама страница.
  }
}

export function forgetCodeStep() {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    // Нечего стирать.
  }
}

/** Сколько секунд осталось до «Прислать ещё раз». */
export const codePauseLeft = (at: number) =>
  Math.max(0, Math.ceil((at + CODE_PAUSE_MS - Date.now()) / 1000))
