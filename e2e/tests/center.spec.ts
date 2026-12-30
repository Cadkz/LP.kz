import { expect, open, test } from './stand'

// Ответы центра 30.12.2026.

test('имя из таблицы без карточки тренера нигде не выходит', async ({ page }) => {
  for (const path of ['/schedule', '/courses', '/courses/stend-no-seats']) {
    await open(page, path)
    expect(await page.content()).not.toContain('Неизвестнов')
  }
})

test('адрес выключенного тренера ведёт к списку тренеров', async ({ page }) => {
  await page.goto('/trainers/byvshev-semen')
  await expect(page).toHaveURL(/\/trainers$/)
  await expect(page.getByText('Бывшев')).toHaveCount(0)
})
