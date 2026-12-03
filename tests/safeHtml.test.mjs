import assert from 'node:assert/strict'
import test from 'node:test'
import { safeHtml } from '../src/domain/safeHtml.mjs'

test('safeHtml: обычная разметка остаётся как есть', () => {
  const html = '<h2>Курс</h2><p>Текст <a href="/courses">ссылка</a></p><img src="/a.png" alt="a">'
  assert.equal(safeHtml(html), html)
})

test('safeHtml: скрипты, стили и формы убираются целиком', () => {
  assert.equal(safeHtml('<p>a</p><script>alert(1)</script><style>p{}</style>'), '<p>a</p>')
  assert.equal(safeHtml('<form action="x"><input name="a"></form><p>b</p>'), '<p>b</p>')
})

test('safeHtml: обработчики событий и javascript: убираются', () => {
  assert.equal(safeHtml('<img src="a.png" onerror="alert(1)">'), '<img src="a.png">')
  assert.equal(safeHtml('<a href="javascript:alert(1)">x</a>'), '<a href="#">x</a>')
  assert.equal(safeHtml("<a href=' JAVASCRIPT:alert(1)'>x</a>"), '<a href="#">x</a>')
})

test('safeHtml: видео YouTube остаётся, чужие iframe — нет', () => {
  const video = '<iframe src="https://www.youtube.com/embed/abc_1" allowfullscreen></iframe>'
  assert.equal(safeHtml(video), video)
  assert.equal(safeHtml('<iframe src="https://evil.example/"></iframe>'), '')
})

test('safeHtml: пустой текст', () => {
  assert.equal(safeHtml(null), '')
})
