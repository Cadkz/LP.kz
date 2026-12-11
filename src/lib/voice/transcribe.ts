import { transcriptionFields, transcriptText } from '@/domain/voiceInput.mjs'

/** Расшифровка дольше 30 с — что-то не так: клиенту лучше написать текстом. */
const TIMEOUT_MS = 30_000
/** OPENAI_BASE_URL — только для проверки с подставным сервером; на сайте пусто. */
const endpoint = () =>
  `${process.env.OPENAI_BASE_URL?.trim() || 'https://api.openai.com/v1'}/audio/transcriptions`
/** Модель по умолчанию: новая gpt-transcribe (gpt-4o-transcribe OpenAI отключает 26.02.2027). */
const DEFAULT_MODEL = 'gpt-transcribe'

/**
 * Голосовой ввод включён: есть ключ OpenAI (OPENAI_API_KEY) и он не выключен вручную
 * (VOICE_INPUT=off). Без ключа кнопки микрофона на сайте нет.
 */
export function voiceInputOn() {
  if (process.env.VOICE_INPUT?.trim().toLowerCase() === 'off') return false
  return Boolean(process.env.OPENAI_API_KEY?.trim())
}

type Audio = { bytes: Uint8Array; ext: string; type: string }
type Hints = { prompt: string; keywords: string[]; maxChars: number }

export type TranscribeResult =
  | { ok: true; text: string }
  | { ok: false; reason: 'off' | 'rejected' | 'failed' }

async function send(audio: Audio, hints: Hints, withHints: boolean) {
  const model = process.env.VOICE_MODEL?.trim() || DEFAULT_MODEL
  const form = new FormData()
  for (const [name, value] of transcriptionFields({ model, ...hints, hints: withHints }))
    form.append(name, value)
  // Копия байтов в обычный ArrayBuffer: Blob не принимает представление поверх общего буфера.
  form.append('file', new Blob([audio.bytes.slice()], { type: audio.type }), `voice.${audio.ext}`)
  return fetch(endpoint(), {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY?.trim() ?? ''}` },
    body: form,
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: 'no-store',
  })
}

/**
 * Запись → текст через OpenAI. Файл передаётся только в OpenAI и нигде не сохраняется: ни на
 * диске, ни в базе, ни в журнале сервера. В журнал пишется только код ошибки, без текста речи.
 */
export async function transcribe(audio: Audio, hints: Hints): Promise<TranscribeResult> {
  if (!voiceInputOn()) return { ok: false, reason: 'off' }
  try {
    let response = await send(audio, hints, true)
    // Модель не приняла список языков или слов (например, язык не поддерживается) — повторяем
    // один раз только с текстом-подсказкой.
    if (response.status === 400) response = await send(audio, hints, false)
    if (!response.ok) {
      console.error(`Голосовой ввод: OpenAI ответил ${response.status}`)
      return { ok: false, reason: response.status === 400 ? 'rejected' : 'failed' }
    }
    return { ok: true, text: transcriptText(await response.json(), hints.maxChars) }
  } catch (error) {
    console.error(`Голосовой ввод: нет ответа OpenAI (${(error as Error).name})`)
    return { ok: false, reason: 'failed' }
  }
}
