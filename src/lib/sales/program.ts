import { createHmac } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import { bookingShort } from '@/domain/cart.mjs'
import { splitProgram } from '@/domain/courseProgram.mjs'
import { dayText } from '@/domain/courseSchedule.mjs'
import { FORMAT_LABELS, getCourse, type LaunchItem } from '../catalog'
import { getContacts } from '../contacts'
import { getCourseBlocks } from '../coursePage'
import { formatKzt } from '../format'
import { siteUrl } from '../seo'
import type { ProgramModel, Row } from './programPdf'

/** Ключ ссылки на PDF программы: открыть её может тот, кто оставил контакт (мягкая защита). */
export function programKey(slug: string) {
  const secret = process.env.PAYLOAD_SECRET ?? 'lp'
  return createHmac('sha256', secret).update(`program:${slug}`).digest('base64url').slice(0, 22)
}

export const programPath = (slug: string) => `/api/course-program?c=${slug}&key=${programKey(slug)}`

export const programFileName = (slug: string) => `programma-${slug}.pdf`

const PHOTO_TIMEOUT_MS = 5000

/**
 * Баннер курса для PDF — та же картинка, что на странице курса (public/images/covers): с диска
 * сайта, иначе по сети. pdfkit читает только JPEG и PNG, обложки — WebP: перевод в JPEG.
 */
async function loadBanner(src: string): Promise<Buffer | null> {
  try {
    let source: Buffer | null = null
    if (src.startsWith('/images/')) {
      const file = path.join(process.cwd(), 'public', path.normalize(src))
      if (file.startsWith(path.join(process.cwd(), 'public') + path.sep))
        source = await readFile(file).catch(() => null)
    }
    if (!source) {
      const response = await fetch(new URL(src, siteUrl()), {
        signal: AbortSignal.timeout(PHOTO_TIMEOUT_MS),
      })
      source = response.ok ? Buffer.from(await response.arrayBuffer()) : null
    }
    if (!source) return null
    return await sharp(source)
      .flatten({ background: { r: 255, g: 255, b: 255 } })
      .resize({ width: 1400, height: 560, fit: 'cover', withoutEnlargement: true })
      .jpeg({ quality: 82 })
      .toBuffer()
  } catch {
    return null
  }
}

const LEVELS = { start: 'С нуля', working: 'Для тех, кто уже работает в программе' } as const

/** Строка запуска для таблицы групп: «15–28 декабря · 19:00–20:30 · Онлайн в Zoom». */
function launchLine(launch: LaunchItem) {
  return [
    launch.period,
    launch.time ? `${launch.time} (Астана)` : null,
    FORMAT_LABELS[launch.format],
    launch.trainer ? `тренер ${launch.trainer.title}` : null,
  ]
    .filter(Boolean)
    .join(' · ')
}

/** Цена словами для таблицы «Коротко о курсе». */
function priceRows(offer: NonNullable<Awaited<ReturnType<typeof getCourse>>>['offer']): Row[] {
  if (!offer) return []
  const rows: Row[] = [
    {
      name: 'Стоимость за слушателя',
      value: [
        formatKzt(offer.price),
        offer.regularPrice && offer.earlyUntil
          ? `ранняя цена до ${dayText(offer.earlyUntil, '')}, потом ${formatKzt(offer.regularPrice)}`
          : null,
      ]
        .filter(Boolean)
        .join(' — '),
    },
  ]
  if (offer.monthly && offer.months)
    rows.push({
      name: 'Рассрочка Kaspi',
      value: `${formatKzt(offer.monthly)} в месяц, ${offer.months} мес.`,
    })
  if (offer.bonus > 0)
    rows.push({
      name: 'Бонусы',
      value: `${formatKzt(offer.bonus)} начислим бонусами после полной оплаты без рассрочки — на следующие курсы`,
    })
  if (offer.booking)
    rows.push({
      name: 'Бронь места',
      value: `${formatKzt(offer.booking)}, остаток — до старта. ${bookingShort(offer.cancelDays, offer.refundable)}`,
    })
  return rows
}

/** Данные для PDF программы курса; курса нет или он снят — null. */
export async function programModel(slug: string): Promise<ProgramModel | null> {
  const page = await getCourse(slug)
  if (!page) return null
  const { doc, card, launches, trainers, offer } = page
  const [blocks, contacts, banner] = await Promise.all([
    getCourseBlocks(doc, card),
    getContacts(),
    loadBanner(card.image),
  ])
  const open = launches.filter((launch) => launch.state === 'sale' || launch.state === 'reserve')
  const next = card.next
  const formats = [...new Set(open.map((launch) => launch.format))]
  const facts: Row[] = [
    ...(card.duration ? [{ name: 'Длительность', value: card.duration }] : []),
    ...(card.level ? [{ name: 'Уровень', value: LEVELS[card.level] }] : []),
    ...(formats.length || card.formats.length
      ? [
          {
            name: 'Формат',
            value: (formats.length ? formats : card.formats)
              .map((f) => FORMAT_LABELS[f])
              .join(', '),
          },
        ]
      : []),
    ...(next ? [{ name: 'Ближайшая группа', value: launchLine(next) }] : []),
    ...priceRows(offer),
    ...(blocks.certificate ? [{ name: 'Документ', value: 'Сертификат о прохождении курса' }] : []),
    ...(trainers.length
      ? [
          {
            name: trainers.length > 1 ? 'Тренеры' : 'Тренер',
            value: trainers.map((t) => t.title).join(', '),
          },
        ]
      : []),
  ]
  const program = splitProgram(doc.description)
  const phone =
    contacts.callPhone ?? contacts.phones.find((item) => item.mobile) ?? contacts.phones[0]
  const contactRows: Row[] = [
    ...(phone ? [{ name: 'Телефон', value: phone.label }] : []),
    ...(contacts.whatsappHref
      ? [{ name: 'WhatsApp', value: phone?.mobile ? phone.label : 'есть' }]
      : []),
    ...(contacts.email ? [{ name: 'Почта', value: contacts.email }] : []),
    ...(contacts.address ? [{ name: 'Адрес', value: contacts.address }] : []),
    ...(contacts.hours ? [{ name: 'Часы работы', value: contacts.hours }] : []),
    { name: 'Сайт', value: 'l-p.kz' },
  ]
  return {
    title: doc.title,
    date: new Intl.DateTimeFormat('ru-RU', { timeZone: 'Asia/Almaty' }).format(new Date()),
    outcome: blocks.outcome,
    summary: card.summary,
    banner,
    facts,
    audience: blocks.audience.map((item) => ({ title: item.title, text: item.text || null })),
    skills: blocks.skills,
    program,
    text: program ? null : (doc.description ?? null),
    launches: open.slice(0, 5).map((launch) => ({
      name: launch.period,
      value: [
        launch.time ? `${launch.time} (Астана)` : null,
        FORMAT_LABELS[launch.format],
        launch.trainer ? `тренер ${launch.trainer.title}` : null,
        launch.state === 'reserve' ? 'резерв — запись откроется позже' : null,
      ]
        .filter(Boolean)
        .join(' · '),
    })),
    howItWorks: blocks.howItWorks,
    contacts: contactRows,
    url: `${siteUrl()}/courses/${slug}`,
  }
}
