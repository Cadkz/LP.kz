// Разметка списка отзывов старого l-p.kz (04.12.2026). .txt, а не .html: в настоящей разметке пустые <h4>, Biome на них ругается.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { reviewList } from '../src/domain/lpLegacy.mjs'

const html = readFileSync(new URL('./fixtures/lp-reviews.txt', import.meta.url), 'utf8')

test('отзывы старого сайта: автор, должность, организация, курс, текст', () => {
  const list = reviewList(html)
  assert.equal(list.length, 3, 'отзыв без текста пропущен')
  assert.deepEqual(list[0], {
    id: '3988',
    courseId: '2934',
    name: 'Муталханова Ф.Б.',
    position: 'Преподаватель',
    company: 'НАО «Казахский агротехнический исследовательский университет имени С. Сейфуллина»',
    text: list[0]?.text,
  })
  assert.match(list[0]?.text ?? '', /^Курс оставил положительное впечатление\..*AutoCAD\.$/)
  assert.equal(
    list[1]?.position,
    'Зам. директора Института Земельных ресурсов и архитектуры по НИР и интернационализации',
  )
  assert.deepEqual([list[2]?.name, list[2]?.position, list[2]?.courseId], ['Юнусов М.Т.', '', null])
  assert.match(list[2]?.text ?? '', /«воды»/)
})
