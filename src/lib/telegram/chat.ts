import type { Payload } from 'payload'
import { type Group, groupsFromUpdates } from '@/domain/telegram.mjs'
import { loadState, saveState } from '../integrations'
import { telegramCall } from './api'

/** Куда писать: группа владельца и менеджера. Хранится в служебной записи «telegram». */
export type TelegramChat = {
  chat: Group | null
  /** Бот найден в нескольких группах — администратор выбирает сам на странице «Telegram». */
  candidates: Group[]
  linkedAt: string | null
}

const KEY = 'telegram'

export async function loadChat(payload: Payload): Promise<TelegramChat> {
  const state = await loadState<Partial<TelegramChat>>(payload, KEY)
  return {
    chat: state?.chat ?? null,
    candidates: state?.candidates ?? [],
    linkedAt: state?.linkedAt ?? null,
  }
}

export async function linkChat(payload: Payload, chat: Group) {
  await saveState(payload, KEY, { chat, candidates: [], linkedAt: new Date().toISOString() })
}

/** Группа стала супергруппой: у Telegram у неё новый номер. */
export async function moveChat(payload: Payload, chat: Group, id: string) {
  await linkChat(payload, { ...chat, id })
}

export type FoundChat =
  | { status: 'linked'; chat: Group }
  | { status: 'choose'; candidates: Group[] }
  | { status: 'none' }
  | { status: 'error'; error: string }

/**
 * Ищет группу, куда добавили бота. Одна — подключаем, несколько — не угадываем: в сообщениях
 * телефоны клиентов, чужой группе они уйти не должны. Telegram помнит события только сутки.
 * `waitSec` — сколько ждать нового события, если их нет (кнопка в админке: пока ждём, человек
 * пишет в группе /start).
 */
export async function findChat(payload: Payload, waitSec = 0): Promise<FoundChat> {
  const reply = await telegramCall(
    'getUpdates',
    { limit: 100, timeout: waitSec, allowed_updates: ['message', 'my_chat_member'] },
    waitSec * 1000 + 8000,
  )
  if (!reply.ok) return { status: 'error', error: reply.error }
  const groups = groupsFromUpdates(reply.result)
  const [only] = groups
  if (!only) return { status: 'none' }
  if (groups.length > 1) {
    const current = await loadChat(payload)
    await saveState(payload, KEY, { ...current, candidates: groups })
    return { status: 'choose', candidates: groups }
  }
  await linkChat(payload, only)
  return { status: 'linked', chat: only }
}
