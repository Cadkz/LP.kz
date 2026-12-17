import { defineConfig } from '@playwright/test'
import { SITE_URL } from './e2e/stand/settings.mjs'

/**
 * Проверка сайта в браузере (запуск — pnpm e2e, описание — e2e/README.md): каждый тест проходит
 * на компьютере (1440) и телефоне (390). Сайт и базу поднимает e2e/stand/run.mjs.
 */
export default defineConfig({
  testDir: './e2e/tests',
  outputDir: './test-results',
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: 2,
  retries: 0,
  forbidOnly: true,
  reporter: [['list']],
  use: {
    baseURL: SITE_URL,
    locale: 'ru-RU',
    timezoneId: 'Asia/Almaty',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: '1440', use: { viewport: { width: 1440, height: 900 } } },
    {
      name: '390',
      use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
    },
  ],
})
