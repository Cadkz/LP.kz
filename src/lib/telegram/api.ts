import { telegramProblem } from '@/domain/telegram.mjs'

/**
 * Запросы к Telegram Bot API. Токен — только в переменной TELEGRAM_BOT_TOKEN (Vercel); он входит
 * в адрес запроса, поэтому адрес нигде не пишем: ни в журнал, ни в текст ошибки.
 */

const TIMEOUT_MS = 8000

const token = () => process.env.TELEGRAM_BOT_TOKEN?.trim() ?? ''

/** Бот подключён: токен есть. Группа может быть ещё не найдена. */
export const telegramConfigured = () => token() !== ''

export type TelegramReply =
  | { ok: true; result: unknown }
  | { ok: false; status: number; error: string; migrateTo: string | null }

/** Имя бота, чей токен лежит на Vercel (@имя): видно, тот ли бот добавлен в группу. */
export async function botName() {
  const reply = await telegramCall('getMe')
  if (!reply.ok) return { ok: false as const, error: reply.error }
  const name = (reply.result as { username?: string } | null)?.username ?? ''
  return { ok: true as const, name }
}

type Answer = {
  ok?: boolean
  result?: unknown
  description?: string
  parameters?: { migrate_to_chat_id?: number }
}

export async function telegramCall(
  method: string,
  body: Record<string, unknown> = {},
  timeoutMs = TIMEOUT_MS,
): Promise<TelegramReply> {
  // TELEGRAM_API_URL — только для проверки на своём компьютере (подставной сервер).
  const base = process.env.TELEGRAM_API_URL?.trim() || 'https://api.telegram.org'
  try {
    const response = await fetch(`${base}/bot${token()}/${method}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
      cache: 'no-store',
    })
    const answer = (await response.json().catch(() => ({}))) as Answer
    if (response.ok && answer.ok) return { ok: true, result: answer.result }
    const moved = answer.parameters?.migrate_to_chat_id
    return {
      ok: false,
      status: response.status,
      error: telegramProblem(response.status, answer.description ?? ''),
      migrateTo: moved ? String(moved) : null,
    }
  } catch {
    return {
      ok: false,
      status: 0,
      error: 'Telegram не ответил вовремя. Сайт повторит сам.',
      migrateTo: null,
    }
  }
}
