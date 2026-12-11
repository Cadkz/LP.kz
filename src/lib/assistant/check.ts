import type { Payload } from 'payload'
import { ModelError } from '@/domain/anthropicChat.mjs'
import { hasPrice, isQuickAction, type StoredMessage, validateChat } from '@/domain/assistant.mjs'
import { checkReply, describeCall, parseHistory } from '@/domain/assistantCheck.mjs'
import { dialogLanguage } from '@/domain/chatLanguage.mjs'
import { assistantMode, modelSettings } from './provider'
import { answerMessages, type ToolCall } from './service'

/** Режим консультанта словами — для страницы проверки. */
export function assistantStatus() {
  const mode = assistantMode()
  if (mode === 'model') return { mode, label: `Модель подключена: ${modelSettings().model}` }
  if (mode === 'demo')
    return { mode, label: 'Демо-режим: модель не подключена, Лайни ищет по каталогу курсов' }
  return { mode: 'off' as const, label: 'Консультант выключен' }
}

/** Почему нет ответа — словами для отчёта: таймаут, пустой ответ, обрыв связи. */
function failureReason(error: unknown) {
  if (error instanceof Error && error.name === 'TimeoutError')
    return 'Модель не ответила: не уложилась в 30 секунд'
  if (error instanceof ModelError) return `Модель не ответила: ${error.message.toLowerCase()}`
  return 'Модель не ответила: обрыв связи'
}

export type CheckResult =
  | {
      ok: true
      reply: string
      cards: { title: string; href: string }[]
      replies: string[]
      calls: string[]
      flags: ReturnType<typeof checkReply>
      ms: number
    }
  | { ok: false; error: string; status: number }

/**
 * Один вопрос со страницы «Проверка Лайни»: тот же ответ, что получил бы клиент (правила, инструменты,
 * цены сервера), но разговор не сохраняется и в журнал «Диалоги Лайни» не попадает.
 * history — прошлые шаги разговора («Revit → с нуля»): Лайни отвечает, помня их.
 */
export async function checkQuestion(
  payload: Payload,
  question: unknown,
  history?: unknown,
): Promise<CheckResult> {
  const mode = assistantMode()
  if (!mode) return { ok: false, error: 'Консультант выключен (MODEL_PROVIDER)', status: 409 }
  const checked = validateChat({ conversationId: crypto.randomUUID(), message: question })
  if (!checked.ok) return { ok: false, error: checked.error, status: 400 }
  const previous = parseHistory(history)
  if (!previous) return { ok: false, error: 'Прошлые шаги разговора не того вида', status: 400 }
  const at = new Date().toISOString()
  const calls: ToolCall[] = []
  const started = Date.now()
  const talk: StoredMessage[] = [
    ...previous.flatMap((turn) => [
      { role: 'user' as const, content: turn.question, at },
      { role: 'assistant' as const, content: turn.reply, at },
    ]),
    { role: 'user', content: checked.value.message, at },
  ]
  try {
    const answer = await answerMessages(payload, mode, talk, {
      onTool: (call) => calls.push(call),
    })
    return {
      ok: true,
      reply: answer.reply,
      cards: answer.cards.map(({ title, href }) => ({ title, href })),
      replies: answer.replies,
      calls: calls.map(describeCall),
      flags: [
        ...checkReply(answer.reply, calls, dialogLanguage(talk, 'ru', isQuickAction)),
        // Что увидит клиент под ответом, кроме текста и карточек (аудит 21.10.2026, Ка3 и Ка4).
        ...(answer.form
          ? [{ level: 'info' as const, text: 'Сразу открылась форма связи: имя и телефон' }]
          : answer.handoff
            ? [{ level: 'info' as const, text: 'Под ответом кнопка формы для менеджера' }]
            : []),
        ...(hasPrice(answer.reply)
          ? [{ level: 'info' as const, text: 'Под ответом кнопка «Прислать в WhatsApp»' }]
          : []),
      ],
      ms: Date.now() - started,
    }
  } catch (error) {
    const status = error instanceof ModelError ? error.status : null
    console.error(
      'Проверка Лайни: модель не ответила',
      error instanceof Error ? error.name : 'Error',
      status,
    )
    return {
      ok: false,
      status: 502,
      error:
        status === 401
          ? 'Модель отклонила ключ (401): проверьте MODEL_API_KEY в настройках Vercel'
          : status === 429
            ? 'Модель просит подождать (429): лимит запросов или расходов'
            : status
              ? `Модель не ответила (код ${status})`
              : failureReason(error),
    }
  }
}
