import { ASSISTANT_LIMITS } from '@/domain/assistant.mjs'
import { createRateLimiter } from '@/domain/rateLimit.mjs'
import { sniffAudio, VOICE_LIMITS, voiceLang } from '@/domain/voiceInput.mjs'
import { VOICE_KEYWORDS, VOICE_PROMPTS } from '@/domain/voiceSite.mjs'
import { clientHash } from '@/lib/clientHash'
import { transcribe, voiceInputOn } from '@/lib/voice/transcribe'

const DAY = 24 * 60 * 60 * 1000
const globalStore = globalThis as {
  __voiceMinute?: ReturnType<typeof createRateLimiter>
  __voiceDay?: ReturnType<typeof createRateLimiter>
  __voiceAll?: ReturnType<typeof createRateLimiter>
}
// Один человек: 8 записей в минуту и 60 в день. Весь сайт: 1500 в день — потолок расходов
// (минута ≈ 0,0045 $, то есть не больше ~7 $ в день даже при злоупотреблении).
globalStore.__voiceMinute ??= createRateLimiter({ limit: 8, windowMs: 60_000 })
globalStore.__voiceDay ??= createRateLimiter({ limit: 60, windowMs: DAY })
globalStore.__voiceAll ??= createRateLimiter({ limit: 1500, windowMs: DAY, maxKeys: 1 })
const perMinute = globalStore.__voiceMinute
const perDay = globalStore.__voiceDay
const overall = globalStore.__voiceAll

/** Запас на поля формы сверх самого файла. */
const FORM_OVERHEAD = 16 * 1024

export const maxDuration = 60

function reply(body: Record<string, unknown>, status: number) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
}

/** Файл записи из формы: только настоящий аудиофайл известного формата и не больше предела. */
async function readAudio(request: Request) {
  let form: FormData
  try {
    form = await request.formData()
  } catch {
    return { error: reply({ status: 'bad_request' }, 400) }
  }
  const file = form.get('audio')
  if (!(file instanceof Blob) || file.size === 0)
    return { error: reply({ status: 'bad_request' }, 400) }
  if (file.size > VOICE_LIMITS.maxBytes) return { error: reply({ status: 'too_long' }, 413) }
  const bytes = new Uint8Array(await file.arrayBuffer())
  const format = sniffAudio(bytes)
  if (!format) return { error: reply({ status: 'bad_request' }, 415) }
  return { audio: { bytes, ...format }, lang: voiceLang(form.get('lang')) }
}

/** Не чаще 8 раз в минуту и 60 в день с одного адреса, не больше 1500 в день на весь сайт. */
function allowed(request: Request) {
  const hash = clientHash(request)
  if (hash && (!perMinute.check(hash).allowed || !perDay.check(hash).allowed)) return false
  return overall.check('all').allowed
}

/**
 * Голосовой ввод в чате: запись из браузера (поле audio, до минуты) → текст. Текст возвращается в
 * поле ввода, клиент сам проверяет и отправляет. Запись не сохраняется — только передаётся в OpenAI
 * (src/lib/voice/transcribe.ts). Нет ключа OpenAI — 404, кнопки микрофона на сайте тоже нет.
 */
export async function POST(request: Request) {
  if (!voiceInputOn()) return reply({ status: 'unavailable' }, 404)
  if (!request.headers.get('content-type')?.startsWith('multipart/form-data'))
    return reply({ status: 'bad_request' }, 415)
  const length = Number(request.headers.get('content-length') ?? 0)
  if (length > VOICE_LIMITS.maxBytes + FORM_OVERHEAD) return reply({ status: 'too_long' }, 413)
  if (!allowed(request)) return reply({ status: 'rate_limited' }, 429)

  const read = await readAudio(request)
  if ('error' in read) return read.error
  const result = await transcribe(read.audio, {
    prompt: VOICE_PROMPTS[read.lang],
    keywords: VOICE_KEYWORDS,
    maxChars: ASSISTANT_LIMITS.messageChars,
  })
  if (!result.ok) return reply({ status: result.reason }, result.reason === 'off' ? 404 : 502)
  return reply({ status: result.text ? 'ok' : 'empty', text: result.text }, 200)
}
