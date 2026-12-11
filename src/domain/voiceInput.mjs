// Голосовой ввод в чате консультанта: общие правила без привязки к сайту (переносится на l-p.kz
// как есть). Запись идёт в браузере, расшифровка — на сервере сайта через OpenAI
// (src/lib/voice/transcribe.ts). Записи нигде не сохраняются: файл живёт только в памяти запроса.
// Слова и подсказки конкретного сайта — в src/domain/voiceSite.mjs.

/** Ограничения записи: длина, размер файла, сколько раз в минуту. */
export const VOICE_LIMITS = {
  /** Запись сама останавливается через минуту — вопрос консультанту дольше не бывает. */
  maxSeconds: 60,
  /** Короче — скорее всего, случайное нажатие. */
  minMs: 600,
  /** Минута в Opus ≈ 0,3 МБ, в AAC (Safari) ≈ 1 МБ: 4 МБ — с большим запасом. */
  maxBytes: 4 * 1024 * 1024,
  /** Битрейт записи: речи хватает, файл маленький. */
  bitsPerSecond: 32_000,
}

/** Языки, которые ждём в речи: клиент может начать по-русски и перейти на казахский. */
export const VOICE_LANGUAGES = ['ru', 'kk', 'en']

/**
 * Форматы записи по порядку предпочтения. Chrome, Edge, Firefox пишут WebM/Opus, Safari — MP4/AAC.
 * Браузер выбирает первый, который умеет (MediaRecorder.isTypeSupported).
 */
export const RECORDING_TYPES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4',
  'audio/ogg;codecs=opus',
]

/**
 * Формат файла по первым байтам — не по тому, что прислал браузер: сервер передаёт в OpenAI только
 * настоящие аудиофайлы известных форматов. null — не аудио или формат не поддерживается.
 * @param {Uint8Array} bytes
 * @returns {{ ext: string, type: string } | null}
 */
export function sniffAudio(bytes) {
  if (bytes.length < 12) return null
  const at = (offset, text) =>
    [...text].every((char, i) => bytes[offset + i] === char.charCodeAt(0))
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3)
    return { ext: 'webm', type: 'audio/webm' }
  if (at(4, 'ftyp')) return { ext: 'mp4', type: 'audio/mp4' }
  if (at(0, 'OggS')) return { ext: 'ogg', type: 'audio/ogg' }
  if (at(0, 'RIFF') && at(8, 'WAVE')) return { ext: 'wav', type: 'audio/wav' }
  return null
}

/**
 * Слова-подсказки для модели: по одному на строку, без < > и переводов строки (иначе OpenAI
 * отклоняет весь запрос), без повторов, не больше max.
 * @param {string[]} words
 * @param {number} [max]
 */
export function cleanKeywords(words, max = 60) {
  const seen = new Set()
  const out = []
  for (const word of words) {
    const value = String(word)
      .replace(/[<>\r\n]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
    if (!value || value.length > 60 || seen.has(value.toLowerCase())) continue
    seen.add(value.toLowerCase())
    out.push(value)
    if (out.length >= max) break
  }
  return out
}

/**
 * Язык интерфейса из запроса: ru, kk или en, остальное — ru.
 * @param {unknown} value
 * @returns {'ru' | 'kk' | 'en'}
 */
export function voiceLang(value) {
  return value === 'kk' || value === 'en' ? value : 'ru'
}

/**
 * Модели нового поколения (gpt-transcribe) понимают списки языков и слов-подсказок; прежние
 * (gpt-4o-transcribe, gpt-4o-mini-transcribe, whisper-1) — только текст-подсказку.
 * @param {string} model
 */
export function supportsHints(model) {
  return !/^(gpt-4o|whisper)/.test(model)
}

/**
 * Поля запроса к OpenAI /v1/audio/transcriptions (кроме самого файла).
 * hints: false — без списков языков и слов (запасной повтор, если модель их не приняла).
 * @param {{ model: string, prompt: string, keywords: string[], hints?: boolean }} options
 * @returns {[string, string][]}
 */
export function transcriptionFields({ model, prompt, keywords, hints = true }) {
  /** @type {[string, string][]} */
  const fields = [
    ['model', model],
    ['response_format', 'json'],
  ]
  if (prompt) fields.push(['prompt', prompt])
  if (hints && supportsHints(model)) {
    for (const lang of VOICE_LANGUAGES) fields.push(['languages[]', lang])
    for (const word of cleanKeywords(keywords)) fields.push(['keywords[]', word])
  }
  return fields
}

/**
 * Текст из ответа OpenAI: лишние пробелы убраны, длина — не больше поля ввода чата.
 * Пустая строка — модель ничего не расслышала.
 * @param {unknown} body
 * @param {number} maxChars
 */
export function transcriptText(body, maxChars) {
  const raw =
    body && typeof body === 'object' && 'text' in body && typeof body.text === 'string'
      ? body.text
      : ''
  const text = raw.replace(/\s+/g, ' ').trim()
  return text.length > maxChars ? text.slice(0, maxChars).trimEnd() : text
}

/**
 * Куда вставить расшифровку: в пустое поле — как есть, к уже написанному — через пробел.
 * @param {string} current
 * @param {string} spoken
 * @param {number} maxChars
 */
export function appendSpoken(current, spoken, maxChars) {
  const base = current.trimEnd()
  const joined = base ? `${base} ${spoken}` : spoken
  return joined.slice(0, maxChars)
}

/** Секунды → «0:07». */
export function formatSeconds(total) {
  const seconds = Math.max(0, Math.floor(total))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}
