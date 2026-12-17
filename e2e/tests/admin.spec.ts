import { ADMIN } from '../stand/settings.mjs'
import { expect, SITE_URL, test } from './stand'

test.describe.configure({ mode: 'serial' })

test('админка: вход, разделы, загрузка картинки', async ({ page }, info) => {
  await page.goto('/admin')
  await expect(page).toHaveURL(/\/admin\/login/)
  await page.locator('input[name="email"]').fill(ADMIN.email)
  await page.locator('input[name="password"]').fill(ADMIN.password)
  await page.locator('button[type="submit"]').click()
  await expect(page).not.toHaveURL(/login/)

  for (const path of [
    '/admin/collections/orders',
    '/admin/collections/courses',
    '/admin/collections/launches',
    '/admin/collections/students',
    '/admin/collections/media',
    '/admin/globals/cabinet-settings',
    '/admin/schedule',
    '/admin/bitrix24',
  ]) {
    await page.goto(path)
    await expect(page.locator('h1').first(), path).toBeVisible()
  }

  // Открыть первый курс, поправить и сохранить.
  await page.goto('/admin/collections/courses')
  await page.locator('table a').first().click()
  await page.locator('#field-shortTitle').fill(`Короткое имя ${info.project.name}`)
  await page.getByRole('button', { name: 'Сохранить' }).first().click()
  await expect(page.getByText(/успешно/i).first()).toBeVisible()

  // Картинка грузится, уменьшается и открывается посетителю без входа.
  const picture = await page.request.get('/images/covers/1.webp')
  const upload = await page.request.post('/api/media', {
    multipart: {
      _payload: JSON.stringify({ alt: 'Картинка стенда' }),
      file: {
        name: `stend-${info.project.name}.webp`,
        mimeType: 'image/webp',
        buffer: await picture.body(),
      },
    },
    headers: { origin: SITE_URL },
  })
  expect(upload.status(), await upload.text()).toBe(201)
  const { doc } = await upload.json()
  const open = await fetch(new URL(doc.url, SITE_URL))
  expect(open.status).toBe(200)
  const small = await fetch(`${SITE_URL}/_next/image?url=${encodeURIComponent(doc.url)}&w=640&q=75`)
  expect(small.status).toBe(200)
  expect(small.headers.get('content-type')).toMatch(/^image\//)
})

test('без входа закрыты заказы, заявки, ученики и служебные адреса', async ({ request }) => {
  for (const path of [
    'orders',
    'course-requests',
    'students',
    'payments',
    'users',
    'certificates',
  ]) {
    const reply = await request.get(`/api/${path}`)
    expect(reply.status(), path).toBe(403)
  }
  expect((await request.get('/api/cron/tick')).status()).toBe(401)
})
