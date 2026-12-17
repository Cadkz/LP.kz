// Картинки для ссылки в WhatsApp, Telegram и соцсетях (og:image): обложка направления и логотип,
// 1200 × 630, JPG — WebP понимают не все мессенджеры. Результат лежит в public/images/og.
// Запуск после смены обложек или логотипа: node scripts/og-images.mjs

import { mkdir, readdir } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const WIDTH = 1200
const HEIGHT = 630
const COVERS = 'public/images/covers'
const OUT = 'public/images/og'
/** --color-ink: фон картинок обложек, шва нет. */
const INK = '#473C3C'

await mkdir(OUT, { recursive: true })
const logo = await sharp('public/images/brand/lp-logo-white.png')
  .trim()
  .resize({ height: 92 })
  .toBuffer()

async function card(source, name) {
  const cover = await sharp(source)
    .resize({ width: WIDTH, height: 480, fit: 'contain', background: INK })
    .toBuffer()
  await sharp({ create: { width: WIDTH, height: HEIGHT, channels: 3, background: INK } })
    .composite([
      { input: cover, left: 0, top: 0 },
      { input: logo, left: 56, top: HEIGHT - 92 - 36 },
    ])
    .jpeg({ quality: 82, mozjpeg: true })
    .toFile(path.join(OUT, `${name}.jpg`))
}

// Обложки направлений и (в папке courses) свои картинки курсов — та же раскладка, что в covers.
const covers = (await readdir(COVERS, { recursive: true })).filter((file) => file.endsWith('.webp'))
await mkdir(path.join(OUT, 'courses'), { recursive: true })
for (const file of covers) await card(path.join(COVERS, file), file.replace(/\.webp$/, ''))
await card('public/images/hero/bim.webp', 'default')
console.log(`Готово: ${covers.length + 1} картинок в ${OUT}`)
