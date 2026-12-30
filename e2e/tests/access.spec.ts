import { createRequire } from 'node:module'
import type { Page } from '@playwright/test'
import { ADMIN } from '../stand/settings.mjs'
import { COURSES, expect, open, putInCart, test } from './stand'

const axePath = createRequire(import.meta.url).resolve('axe-core/axe.min.js')

const PAGES = [
  '/',
  '/courses',
  `/courses/${COURSES.autocad.slug}`,
  `/courses/${COURSES.noDate.slug}`,
  '/schedule',
  '/trainers',
  '/reviews',
  '/news',
  '/about',
  '/contacts',
  '/certification',
  '/cart',
  '/request?kind=question',
  '/request?kind=question&topic=exam',
  '/companies',
  '/search?q=Revit',
  '/cabinet',
]
const CABINET = [
  '/cabinet',
  '/cabinet/orders',
  '/cabinet/certificates',
  '/cabinet/profile',
  '/cabinet/help',
]

type Finding = { id: string; impact: string; target: string; note: string }

/** Контраст, подписи полей и кнопок, порядок заголовков — нормы WCAG 2.2, уровень AA. */
async function findings(page: Page): Promise<string[]> {
  await page.addScriptTag({ path: axePath })
  const list = await page.evaluate(async () => {
    const { axe } = window as unknown as {
      axe: {
        run: (
          root: Document,
          options: object,
        ) => Promise<{
          violations: {
            id: string
            impact: string
            nodes: { target: string[]; any: { message: string }[] }[]
          }[]
        }>
      }
    }
    const { violations } = await axe.run(document, {
      runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'],
    })
    // У текстовых кнопок зона нажатия 44 px — невидимая (::after), axe её не видит. Точка выбора нажимается
    // вместе со всей плашкой (label), axe меряет только сам кружок.
    const wideTouch = (selector: string) => {
      const element = document.querySelector(selector)
      if (!element) return false
      const label = element.closest('label')
      return (
        getComputedStyle(element, '::after').content !== 'none' ||
        (label !== null && label.getBoundingClientRect().height >= 44)
      )
    }
    // Страница прокручена, и кнопка наполовину ушла под липкую шапку — это не мелкая кнопка.
    const underHeader = (selector: string) => {
      const box = document.querySelector(selector)?.getBoundingClientRect()
      const header = document.querySelector('body header')?.getBoundingClientRect()
      return Boolean(box && header && box.top < header.bottom && box.height >= 24)
    }
    return violations.flatMap(({ id, impact, nodes }) =>
      nodes
        .filter((node) => {
          const selector = node.target.join(' ')
          return id !== 'target-size' || !(wideTouch(selector) || underHeader(selector))
        })
        .map((node) => ({
          id,
          impact,
          target: node.target.join(' '),
          note: node.any[0]?.message ?? '',
        })),
    ) as Finding[]
  })
  return list.map((item) => `${item.id} (${item.impact}): ${item.target} — ${item.note}`)
}

/** Страница плавно едет к полю с ошибкой: по пути любое поле на миг оказывается под шапкой — ждём. */
async function scrolled(page: Page) {
  let last = -1
  await expect
    .poll(async () => {
      const before = last
      last = await page.evaluate(() => window.scrollY)
      return last === before
    })
    .toBe(true)
}

for (const theme of ['light', 'dark']) {
  test.describe(`тема ${theme}`, () => {
    test.beforeEach(async ({ page }) => {
      // Без анимаций: полупрозрачный на полпути текст — не нарушение контраста.
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.addInitScript((value) => {
        // Только сама страница: у встроенной карты своё хранилище, оно закрыто.
        if (window === window.top) localStorage.setItem('lp-site-theme', value)
      }, theme)
    })

    for (const path of PAGES)
      test(`удобство: ${path}`, async ({ page }) => {
        await open(page, path)
        await expect(page.locator('html')).toHaveAttribute('data-site-theme', theme)
        expect(await findings(page)).toEqual([])
      })

    test('удобство: оформление заказа с ошибками', async ({ page }) => {
      await putInCart(page, COURSES.autocad)
      expect(await findings(page)).toEqual([])
      await page.locator('form[data-checkout] button[type="submit"]').first().click()
      await expect(page.getByRole('alert').first()).toBeVisible()
      await scrolled(page)
      expect(await findings(page)).toEqual([])
    })

    test('удобство: кабинет ученика (пример)', async ({ page }) => {
      await page.request.post('/api/users/login', { data: ADMIN })
      await page.request.get('/api/admin/cabinet/view?example=1')
      const found: string[] = []
      for (const path of CABINET) {
        await open(page, path)
        found.push(...(await findings(page)).map((text) => `${path}: ${text}`))
      }
      await open(page, '/cabinet')
      const courses = await page
        .locator('main a[href^="/cabinet/courses/"]')
        .evaluateAll((links) => [...new Set(links.map((link) => link.getAttribute('href')))])
      expect(courses.length).toBeGreaterThan(0)
      for (const path of courses) {
        await open(page, path ?? '')
        found.push(...(await findings(page)).map((text) => `${path}: ${text}`))
      }
      expect(found).toEqual([])
    })
  })
}
