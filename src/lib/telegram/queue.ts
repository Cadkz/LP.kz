import type { Payload } from 'payload'
import {
  afterAttempt,
  type Button,
  type Group,
  quietAt,
  splitMessage,
  type TelegramMessage,
} from '@/domain/telegram.mjs'
import type { TelegramMessage as Stored } from '../../../payload-types'
import { telegramCall, telegramConfigured } from './api'
import { findChat, loadChat, moveChat } from './chat'

const options = { overrideAccess: true, depth: 0 } as const
/** Запись зависла в «Отправляется» (сервер остановился посреди отправки) — берём снова. */
const STALE_MS = 5 * 60_000
const GIVE_UP_MS = 24 * 3600_000
const KEEP_MS = 30 * 24 * 3600_000

/**
 * Записывает сообщение в очередь (длинное — частями, кнопки у последней). Событие с тем же ключом
 * уже записано — ничего не делает. Возвращает ключи новых записей.
 */
export async function enqueue(payload: Payload, key: string, message: TelegramMessage) {
  const parts = splitMessage(message.text)
  const keys: string[] = []
  for (const [index, text] of parts.entries()) {
    const partKey = parts.length > 1 ? `${key}#${index + 1}` : key
    const { totalDocs } = await payload.count({
      collection: 'telegram-messages',
      where: { key: { equals: partKey } },
      overrideAccess: true,
    })
    if (totalDocs) continue
    await payload.create({
      collection: 'telegram-messages',
      data: {
        key: partKey,
        state: 'pending',
        text,
        buttons: index === parts.length - 1 ? message.buttons : [],
        attempts: 0,
      },
      ...options,
    })
    keys.push(partKey)
  }
  return keys
}

/** Одно сообщение в группу. Кнопки Telegram не принял — шлём без них: текст важнее. */
export async function sendToChat(
  chat: Group,
  message: { text: string; buttons: Button[] },
  now = new Date(),
) {
  const body = {
    chat_id: chat.id,
    text: message.text,
    parse_mode: 'HTML',
    link_preview_options: { is_disabled: true },
    disable_notification: quietAt(now),
  }
  const keyboard = { inline_keyboard: message.buttons.map((button) => [button]) }
  const reply = await telegramCall(
    'sendMessage',
    message.buttons.length ? { ...body, reply_markup: keyboard } : body,
  )
  const retryPlain =
    !reply.ok && reply.status === 400 && !reply.migrateTo && message.buttons.length > 0
  return retryPlain ? telegramCall('sendMessage', body) : reply
}

/** Одна попытка отправки. Запись забираем условным обновлением — два процесса не пришлют дважды. */
async function deliver(payload: Payload, doc: Stored, chat: Group, now: Date) {
  const claimed = await payload.update({
    collection: 'telegram-messages',
    where: { and: [{ id: { equals: doc.id } }, { updatedAt: { equals: doc.updatedAt } }] },
    data: { state: 'sending' },
    ...options,
  })
  if (!claimed.docs.length) return null
  const message = { text: doc.text, buttons: (doc.buttons as Button[] | null) ?? [] }
  let target = chat
  let reply = await sendToChat(target, message, now)
  if (!reply.ok && reply.migrateTo) {
    target = { ...chat, id: reply.migrateTo }
    await moveChat(payload, chat, target.id)
    reply = await sendToChat(target, message, now)
  }
  const result = reply.ok
    ? { ok: true as const, id: String((reply.result as { message_id?: number })?.message_id ?? '') }
    : { ok: false as const, error: reply.error }
  await payload.update({
    collection: 'telegram-messages',
    id: doc.id,
    data: afterAttempt(doc.attempts ?? 0, result, now),
    ...options,
  })
  // 400 — не понравилось это сообщение, остальные можно слать; другие ошибки — проблема у всех.
  return { ok: reply.ok, stop: !reply.ok && reply.status !== 400, chat: target }
}

/** Группа ещё не подключена — пробуем найти сами (бота добавили, в группе написали сообщение). */
async function currentChat(payload: Payload) {
  const { chat, candidates } = await loadChat(payload)
  if (chat || candidates.length) return chat
  const found = await findChat(payload)
  if (found.status !== 'linked') return null
  await sendToChat(found.chat, {
    text: '👋 <b>Группа подключена к сайту l-p.kz</b>\nСюда будут приходить оплаты, заказы, заявки, брошенные корзины и утренняя сводка в 8:00.',
    buttons: [],
  })
  return found.chat
}

/**
 * Отправляет очередь: новые, неудачные и зависшие сообщения, по порядку. Telegram недоступен —
 * проход останавливается, следующий запуск планировщика продолжит. `keys` — только эти записи.
 */
export async function flushTelegram(payload: Payload, keys?: string[], now = new Date()) {
  if (!telegramConfigured()) return 0
  let chat = await currentChat(payload)
  if (!chat) return 0
  const stale = new Date(now.getTime() - STALE_MS).toISOString()
  const { docs } = await payload.find({
    collection: 'telegram-messages',
    where: keys
      ? { and: [{ key: { in: keys } }, { state: { equals: 'pending' } }] }
      : {
          or: [
            { state: { in: ['pending', 'failed'] } },
            { and: [{ state: { equals: 'sending' } }, { updatedAt: { less_than: stale } }] },
          ],
        },
    sort: 'createdAt',
    limit: 15,
    ...options,
  })
  let sent = 0
  for (const doc of docs) {
    const result = await deliver(payload, doc, chat, now)
    if (!result) continue
    chat = result.chat
    if (result.stop) break
    if (result.ok) sent += 1
  }
  return sent
}

/**
 * Сутки не уходит — больше не пробуем: это уже не новость, всё есть в сводке и админке. Старше
 * 30 дней — удаляем: в записях телефоны клиентов, а сами события есть в заказах и заявках.
 */
export async function cleanTelegram(payload: Payload, now = new Date()) {
  await payload.update({
    collection: 'telegram-messages',
    where: {
      and: [
        { state: { in: ['pending', 'failed'] } },
        { createdAt: { less_than: new Date(now.getTime() - GIVE_UP_MS).toISOString() } },
      ],
    },
    data: { state: 'dead' },
    ...options,
  })
  await payload.delete({
    collection: 'telegram-messages',
    where: { createdAt: { less_than: new Date(now.getTime() - KEEP_MS).toISOString() } },
    ...options,
  })
}
