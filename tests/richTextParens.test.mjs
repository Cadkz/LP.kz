import assert from 'node:assert/strict'
import { test } from 'node:test'
import { markupToHtml } from '../src/domain/bodyHtml.mjs'
import { parseBody, parseInline } from '../src/lib/richText.ts'

// Ошибка 08.11.2026: картинка из Canva «… (1080 x 1080 пикс.).png» выводилась строкой текста.
const canva = '/api/media/file/%D0%92%D0%B5%D0%B1%D0%B8%D0%BD%D0%B0%D1%80%20(1080%20x%201080).png'

test('картинка со скобками в имени файла — картинка', () => {
  const [block] = parseBody(`![](${canva})`)
  assert.deepEqual(block, { type: 'image', alt: '', src: canva })
  assert.match(markupToHtml(`![](${canva})`), /<img src="[^"]*\(1080%20x%201080\)\.png"/)
})

test('ссылка со скобками в адресе и ссылка в скобках', () => {
  assert.deepEqual(parseInline('см. [статью](https://ru.wikipedia.org/wiki/BIM_(model)).'), [
    { text: 'см. ' },
    { text: 'статью', href: 'https://ru.wikipedia.org/wiki/BIM_(model)' },
    { text: '.' },
  ])
  assert.deepEqual(parseInline('(+[WhatsApp](https://wa.me/77015501893))'), [
    { text: '(+' },
    { text: 'WhatsApp', href: 'https://wa.me/77015501893' },
    { text: ')' },
  ])
})

test('ролик ссылкой с адресом вместо текста — плеер, ссылка с подписью — ссылка', () => {
  const [video] = parseBody(
    '[https://www.youtube.com/live/fCCUV0rYynU](https://www.youtube.com/live/fCCUV0rYynU)',
  )
  assert.equal(video.type, 'video')
  assert.equal(video.title, 'Видео')
  const [link] = parseBody('[ProJet 5000 видео](https://www.youtube.com/watch?v=wIo6W4CKScU)')
  assert.equal(link.type, 'paragraph')
  const [plain] = parseBody('[https://cad.kz/upload/file.pdf](https://cad.kz/upload/file.pdf)')
  assert.equal(plain.type, 'paragraph')
})

test('картинка без пустой строки перед текстом и скобки в два уровня', () => {
  const deep = '/api/media/file/%D0%A0%20(%D0%A9%D0%B8%D1%82%20(%D0%BA%D0%B2)).png'
  const blocks = parseBody(`![](${deep})\n[Регистрация](https://pro.cad.kz/webgeo/)\nТекст после.`)
  assert.deepEqual(
    blocks.map((block) => block.type),
    ['image', 'paragraph'],
  )
  assert.equal(blocks[0].src, deep)
  assert.match(markupToHtml(`![](${deep})\nТекст`), /^<p><img[^>]+><\/p>\n<p>Текст<\/p>$/)
})

test('строка со ссылкой https:// — не «Подпись: значение»', () => {
  const blocks = parseBody('[Регистрация](https://pro.cad.kz/webgeo/)\n[Сайт](https://geo5.kz/)')
  assert.equal(blocks[0].type, 'paragraph')
  const requisites = parseBody('БИН: 123456789012\nБанк: Halyk Bank')
  assert.equal(requisites[0].type, 'fields')
})

// Ошибка 08.11.2026: в описании AutoCAD «**AutoCAD Architecture**» выводилось со звёздочками.
test('жирный «**…**» в строке и в пункте списка', () => {
  assert.deepEqual(parseInline('**AutoCAD Architecture** — стены и окна.'), [
    { text: 'AutoCAD Architecture', strong: true },
    { text: ' — стены и окна.' },
  ])
  assert.deepEqual(parseInline('см. [**статью**](/blog) и 2 ** 3'), [
    { text: 'см. ' },
    { text: 'статью', href: '/blog' },
    { text: ' и 2 ** 3' },
  ])
  const [list] = parseBody('- **AutoCAD MEP** — инженерные системы.')
  assert.deepEqual(list, { type: 'list', items: ['**AutoCAD MEP** — инженерные системы.'] })
})

test('курсив «_…_» на сайте, подчёркивания внутри слов — не курсив', () => {
  assert.deepEqual(parseInline('Обычный _курсив_ текст'), [
    { text: 'Обычный ' },
    { text: 'курсив', em: true },
    { text: ' текст' },
  ])
  assert.deepEqual(parseInline('**_оба_** и _**наоборот**_'), [
    { text: 'оба', strong: true, em: true },
    { text: ' и ' },
    { text: 'наоборот', em: true, strong: true },
  ])
  assert.deepEqual(parseInline('файл avs_kz_2026.pdf и __init__'), [
    { text: 'файл avs_kz_2026.pdf и __init__' },
  ])
})
