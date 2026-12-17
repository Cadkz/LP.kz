// Скорость страниц «как на телефоне»: ширина 390, процессор в 4 раза медленнее, медленный 4G
// (1,6 Мбит/с, задержка 150 мс) — условия Lighthouse. Стенд должен работать (run.mjs --serve).
// Запуск: node e2e/stand/speed.mjs [адрес страницы…]. Печатает LCP, CLS и вес; цель — LCP < 2,5 с, CLS < 0,1.

import { chromium } from '@playwright/test'
import { SITE_URL } from './settings.mjs'

const PAGES = [
  '/',
  '/courses',
  '/courses/stend-autocad',
  '/schedule',
  '/trainers',
  '/reviews',
  '/news',
  '/about',
  '/contacts',
  '/cart',
  '/cart?add=stend-autocad:1',
  '/request?kind=question',
  '/cabinet',
]
const RUNS = 3
const SLOW_4G = {
  offline: false,
  latency: 150,
  downloadThroughput: (1.6 * 1024 * 1024) / 8,
  uploadThroughput: (750 * 1024) / 8,
}

/** Копится в странице до её закрытия: сдвиги и последний крупнейший элемент. */
function observe() {
  const found = { lcp: 0, what: '', cls: 0, shifts: [] }
  window.standSpeed = found
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      found.lcp = entry.startTime
      const node = entry.element
      found.what = `${node?.tagName ?? ''} ${(entry.url || node?.textContent || '').slice(0, 60)}`
    }
  }).observe({ type: 'largest-contentful-paint', buffered: true })
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      if (entry.hadRecentInput) continue
      found.cls += entry.value
      for (const { node } of entry.sources) found.shifts.push(node?.className || node?.nodeName)
    }
  }).observe({ type: 'layout-shift', buffered: true })
}

async function measure(browser, path) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  })
  const page = await context.newPage()
  await page.addInitScript(observe)
  const client = await context.newCDPSession(page)
  await client.send('Network.enable')
  await client.send('Network.emulateNetworkConditions', SLOW_4G)
  await client.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  const bytes = { all: 0, Script: 0, Image: 0, Font: 0 }
  const kinds = new Map()
  client.on('Network.responseReceived', (event) => kinds.set(event.requestId, event.type))
  client.on('Network.loadingFinished', (event) => {
    const kind = kinds.get(event.requestId)
    bytes.all += event.encodedDataLength
    if (kind in bytes) bytes[kind] += event.encodedDataLength
  })
  await page.goto(`${SITE_URL}${path}`, { waitUntil: 'load' })
  await page.waitForTimeout(2500)
  const result = await page.evaluate(() => window.standSpeed)
  await context.close()
  return { ...result, bytes }
}

const browser = await chromium.launch()
const kb = (value) => `${Math.round(value / 1024)}`
console.log('LCP, с | CLS | вес КБ (скрипты / картинки / шрифты) | страница | крупнейший элемент')
for (const path of process.argv.length > 2 ? process.argv.slice(2) : PAGES) {
  const runs = []
  for (let i = 0; i <= RUNS; i++) {
    const run = await measure(browser, path)
    // Первый заход готовит картинки на сервере — не считаем.
    if (i) runs.push(run)
  }
  runs.sort((a, b) => a.lcp - b.lcp)
  const { lcp, cls, what, shifts, bytes } = runs[Math.floor(RUNS / 2)]
  const mark = lcp < 2500 && cls < 0.1 ? ' ' : '!'
  console.log(
    `${mark} ${(lcp / 1000).toFixed(2)} | ${cls.toFixed(3)} | ${kb(bytes.all)} (${kb(bytes.Script)} / ${kb(bytes.Image)} / ${kb(bytes.Font)}) | ${path} | ${what}${cls > 0.02 ? ` | сдвигает: ${[...new Set(shifts)].slice(0, 4).join(', ')}` : ''}`,
  )
}
await browser.close()
