import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { test } from 'node:test'
import { courseArtSrc } from '../src/domain/courseArt.mjs'

test('своя картинка курса: по адресу, двойники — общая, нет — null', () => {
  assert.equal(
    courseArtSrc('autodesk-civil-3d-proektirovanie-vneshnih-setey-uglublennyy'),
    '/images/covers/courses/1.webp',
  )
  assert.equal(courseArtSrc('nesushchestvuyushchiy-kurs'), null)
  assert.equal(courseArtSrc(null), null)
})

test('у каждой картинки из списка есть файл', async () => {
  const source = await import('node:fs').then((fs) =>
    fs.readFileSync(new URL('../src/domain/courseArt.mjs', import.meta.url), 'utf8'),
  )
  const numbers = [...source.matchAll(/\['[^']+', (\d+)\]/g)].map((m) => m[1])
  assert.ok(numbers.length > 0)
  for (const n of new Set(numbers))
    assert.ok(existsSync(new URL(`../public/images/covers/courses/${n}.webp`, import.meta.url)), n)
})
