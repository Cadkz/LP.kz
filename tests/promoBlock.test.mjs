import assert from 'node:assert/strict'
import test from 'node:test'
import { htmlToMarkup, markupToHtml } from '../src/domain/bodyHtml.mjs'
import { parsePromo, promoHref, promoMarkup } from '../src/domain/promoBlock.mjs'
import { parseBody } from '../src/lib/richText.ts'

/** Рекламный блок в тексте публикации (13.11.2026): замена сниппетов старого Битрикса. */
const PROMO = [
  ':::promo contacts',
  '### Скидка 30% на SCAD Office',
  'Только до конца декабря.',
  'Успейте **оформить** заказ.',
  '[Оставить заявку](/catalog/scad)',
  ':::',
].join('\n')
const BODY = `Абзац до блока.\n\n${PROMO}\n\n## Раздел\n\nТекст раздела.`
const roundTrip = (markup) => htmlToMarkup(markupToHtml(markup), { bold: true })

test('поля → разметка → поля', () => {
  const markup = promoMarkup({
    title: 'Скидка 30% на SCAD Office',
    text: 'Только до конца декабря.\n\nУспейте **оформить** заказ.',
    button: { label: 'Оставить заявку', href: '/catalog/scad' },
    contacts: true,
  })
  assert.equal(markup, PROMO)
  assert.deepEqual(parsePromo(markup), {
    title: 'Скидка 30% на SCAD Office',
    text: ['Только до конца декабря.', 'Успейте **оформить** заказ.'],
    button: { label: 'Оставить заявку', href: '/catalog/scad' },
    contacts: true,
  })
})

test('пустой блок не сохраняется, кнопка без ссылки не выводится', () => {
  assert.equal(promoMarkup({ title: ' ', text: '', button: { label: '', href: '' } }), '')
  assert.equal(
    promoMarkup({ title: 'Заголовок', button: { label: 'Кнопка', href: '' } }),
    ':::promo\n### Заголовок\n:::',
  )
})

test('служебная разметка в тексте блока становится обычным текстом', () => {
  const markup = promoMarkup({ title: '## Заголовок', text: ':::\n### строка\n![x](/a.png) схема' })
  assert.deepEqual(parsePromo(markup)?.text, ['строка', '[x](/a.png) схема'])
  assert.equal(parsePromo(markup)?.title, 'Заголовок')
})

test('визуальный режим и режим HTML: блок переживает переключение туда и обратно', () => {
  assert.equal(roundTrip(BODY), BODY)
  assert.equal(roundTrip(roundTrip(BODY)), BODY)
  const plain = BODY.replace(':::promo contacts', ':::promo')
  assert.equal(roundTrip(plain), plain)
})

test('правка в режиме HTML меняет блок', () => {
  const html = markupToHtml(BODY)
    .replace('Только до конца декабря.', 'До 31 декабря.')
    .replace('data-contacts="1"', 'data-contacts="0"')
  const promo = parsePromo(htmlToMarkup(html, { bold: true }).split('\n\n')[1] ?? '')
  assert.equal(promo?.contacts, false)
  assert.equal(promo?.text[0], 'До 31 декабря.')
  assert.equal(promo?.button?.href, '/catalog/scad')
})

test('кнопка без data-button (вставили HTML руками) — последняя ссылка', () => {
  const html =
    '<aside data-promo data-contacts="1"><h4>Курс Revit</h4><p>Старт 1 декабря</p><p><a href="https://example.com/x">Записаться</a></p></aside>'
  assert.equal(
    htmlToMarkup(html),
    ':::promo contacts\n### Курс Revit\nСтарт 1 декабря\n[Записаться](https://example.com/x)\n:::',
  )
})

test('сайт: блок плашкой, оглавление и абзацы вокруг не меняются', () => {
  const blocks = parseBody(BODY)
  assert.deepEqual(
    blocks.map((block) => block.type),
    ['paragraph', 'promo', 'heading', 'paragraph'],
  )
  assert.deepEqual(blocks[1], {
    type: 'promo',
    title: 'Скидка 30% на SCAD Office',
    text: ['Только до конца декабря.', 'Успейте **оформить** заказ.'],
    button: { label: 'Оставить заявку', href: '/catalog/scad' },
    contacts: true,
  })
})

test('сайт: ссылка на свой сайт — путём, опасная — без кнопки', () => {
  assert.equal(promoHref('https://l-p.kz/courses/scad?x=1'), '/courses/scad?x=1')
  assert.equal(promoHref('https://www.l-p.kz'), '/')
  assert.equal(promoHref('https://example.com/a'), 'https://example.com/a')
  assert.equal(promoHref('javascript:alert(1)'), null)
  const [block] = parseBody(':::promo\n### Т\n[Кнопка](javascript:alert(1))\n:::')
  assert.equal(block?.type === 'promo' && block.button, null)
})

test('старые тексты без блока разбираются как раньше', () => {
  const old = 'Текст про ::: и promo.\n\n:::promo без конца'
  assert.equal(
    parseBody(old).some((block) => block.type === 'promo'),
    false,
  )
})
