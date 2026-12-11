import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  appendSpoken,
  cleanKeywords,
  formatSeconds,
  sniffAudio,
  supportsHints,
  transcriptionFields,
  transcriptText,
  VOICE_LANGUAGES,
  voiceLang,
} from '../src/domain/voiceInput.mjs'
import { VOICE_KEYWORDS, VOICE_PROMPTS } from '../src/domain/voiceSite.mjs'

const bytes = (...parts) =>
  Uint8Array.from(
    parts.flatMap((part) =>
      typeof part === 'string' ? [...part].map((c) => c.charCodeAt(0)) : part,
    ),
  )

test('формат записи определяется по первым байтам, а не по словам браузера', () => {
  assert.deepEqual(sniffAudio(bytes([0x1a, 0x45, 0xdf, 0xa3], 'xxxxxxxx')), {
    ext: 'webm',
    type: 'audio/webm',
  })
  assert.deepEqual(sniffAudio(bytes([0, 0, 0, 0x20], 'ftypM4A ')), {
    ext: 'mp4',
    type: 'audio/mp4',
  })
  assert.deepEqual(sniffAudio(bytes('OggS', [0, 2, 0, 0, 0, 0, 0, 0])), {
    ext: 'ogg',
    type: 'audio/ogg',
  })
  assert.deepEqual(sniffAudio(bytes('RIFF', [0, 0, 0, 0], 'WAVE')), {
    ext: 'wav',
    type: 'audio/wav',
  })
  assert.equal(sniffAudio(bytes('<html><body>')), null)
  assert.equal(sniffAudio(bytes([0x1a, 0x45])), null)
})

test('слова-подсказки без переводов строк, угловых скобок и повторов', () => {
  assert.deepEqual(cleanKeywords(['AutoCAD', ' autocad ', 'Re\nvit', '<b>', '', 'SCAD  Office']), [
    'AutoCAD',
    'Re vit',
    'b',
    'SCAD Office',
  ])
  assert.equal(cleanKeywords(['x'.repeat(61)]).length, 0)
  assert.equal(cleanKeywords(Array.from({ length: 80 }, (_, i) => `w${i}`)).length, 60)
})

test('слова CAD.kz проходят проверку целиком, подсказки есть на всех языках', () => {
  assert.equal(cleanKeywords(VOICE_KEYWORDS).length, VOICE_KEYWORDS.length)
  for (const lang of VOICE_LANGUAGES) assert.ok(VOICE_PROMPTS[lang].length > 20, lang)
})

test('gpt-transcribe получает языки и слова, прежние модели — только подсказку', () => {
  const fields = transcriptionFields({
    model: 'gpt-transcribe',
    prompt: 'Разговор о САПР',
    keywords: ['AutoCAD', 'GEO5'],
  })
  assert.deepEqual(fields, [
    ['model', 'gpt-transcribe'],
    ['response_format', 'json'],
    ['prompt', 'Разговор о САПР'],
    ['languages[]', 'ru'],
    ['languages[]', 'kk'],
    ['languages[]', 'en'],
    ['keywords[]', 'AutoCAD'],
    ['keywords[]', 'GEO5'],
  ])
  const old = transcriptionFields({
    model: 'gpt-4o-transcribe',
    prompt: 'P',
    keywords: ['AutoCAD'],
  })
  assert.deepEqual(old, [
    ['model', 'gpt-4o-transcribe'],
    ['response_format', 'json'],
    ['prompt', 'P'],
  ])
  const retry = transcriptionFields({
    model: 'gpt-transcribe',
    prompt: 'P',
    keywords: ['A'],
    hints: false,
  })
  assert.ok(!retry.some(([name]) => name.endsWith('[]')))
  assert.equal(supportsHints('whisper-1'), false)
  assert.equal(supportsHints('gpt-4o-mini-transcribe'), false)
  assert.equal(supportsHints('gpt-transcribe'), true)
})

test('текст ответа: пробелы схлопнуты, длина не больше поля чата', () => {
  assert.equal(transcriptText({ text: '  Нужен   AutoCAD\nна год ' }, 100), 'Нужен AutoCAD на год')
  assert.equal(transcriptText({ text: 'abcdef ghi' }, 7), 'abcdef')
  assert.equal(transcriptText({}, 100), '')
  assert.equal(transcriptText(null, 100), '')
  assert.equal(transcriptText({ text: 42 }, 100), '')
})

test('сказанное дописывается к напечатанному через пробел', () => {
  assert.equal(appendSpoken('', 'Нужен Revit', 100), 'Нужен Revit')
  assert.equal(appendSpoken('Добрый день. ', 'Нужен Revit', 100), 'Добрый день. Нужен Revit')
  assert.equal(appendSpoken('abc', 'defgh', 6), 'abc de')
})

test('язык подсказки и время записи', () => {
  assert.equal(voiceLang('kk'), 'kk')
  assert.equal(voiceLang('en'), 'en')
  assert.equal(voiceLang('de'), 'ru')
  assert.equal(voiceLang(null), 'ru')
  assert.equal(formatSeconds(7.9), '0:07')
  assert.equal(formatSeconds(60), '1:00')
  assert.equal(formatSeconds(-3), '0:00')
})
