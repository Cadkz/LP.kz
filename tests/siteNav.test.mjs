import assert from 'node:assert/strict'
import test from 'node:test'
import { FOOTER_COLUMNS, isActiveHref, MAIN_NAV } from '../src/domain/siteNav.mjs'

test('isActiveHref: раздел активен на своей и вложенных страницах', () => {
  assert.equal(isActiveHref('/about', '/about'), true)
  assert.equal(isActiveHref('/about', '/about/oferta'), true)
  assert.equal(isActiveHref('/about', '/aboutus'), false)
  assert.equal(isActiveHref('/courses?format=corporate', '/courses'), true)
})

test('меню: адреса внутренние и не повторяются', () => {
  const hrefs = MAIN_NAV.map((item) => item.href)
  assert.equal(new Set(hrefs).size, hrefs.length)
  for (const column of FOOTER_COLUMNS)
    for (const link of column.links) assert.match(link.href, /^\/[a-z]/)
})
