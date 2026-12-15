import path from 'node:path'
import PDFDocument from 'pdfkit'
import type { Program } from '@/domain/courseProgram.mjs'

/**
 * Программа курса PDF (GROWTH 9, 15.12.2026) — лид-магнит «Скачать программу курса». Вёрстка — по
 * образцу PDF «Характеристики оборудования» cad.kz (src/lib/specSheetPdf.ts там): шапка с логотипом,
 * баннер курса, таблица «Коротко о курсе», для кого, чему научитесь, модули программы, ближайшие
 * группы, как проходит обучение, контакты; подвал «страница N из M». Цвета — токены сайта.
 */

const ASSETS = path.join(process.cwd(), 'src/assets')
const REGULAR = path.join(ASSETS, 'fonts/GolosText-Regular.ttf')
const SEMIBOLD = path.join(ASSETS, 'fonts/GolosText-SemiBold.ttf')
const LOGO = path.join(ASSETS, 'brand/lp-logo-pdf.png')

/** --color-ink, --color-text, --color-text-muted, --color-sand, --color-brand, --color-sand-soft. */
const INK = '#473c3c'
const TEXT = '#2e2727'
const MUTED = '#6f6461'
const BORDER = '#e4dcc9'
const BRAND = '#ed3237'
const SOFT = '#efe9dc'

const MARGIN = 48
const FOOTER = 28
const LOGO_HEIGHT = 34
const LOGO_SMALL = 20
/** Баннер курса: обложки 2,5 : 1 — во всю ширину листа. */
const BANNER_RATIO = 0.4
const NAME_SHARE = 0.32
const GAP = 12

export type Row = { name: string; value: string }

export type ProgramModel = {
  title: string
  /** Дата выгрузки «15.12.2026». */
  date: string
  outcome: string | null
  summary: string | null
  /** Баннер курса JPEG; null — без картинки. */
  banner: Buffer | null
  facts: Row[]
  audience: { title: string; text: string | null }[]
  skills: string[]
  program: Program | null
  /** Описание целиком, если программа не разбилась на модули. */
  text: string | null
  launches: Row[]
  howItWorks: { title: string; text: string }[]
  contacts: Row[]
  url: string
}

type Doc = PDFKit.PDFDocument

/** Разметка сайта → простой текст для PDF: без #, **, ссылок и тегов; пункты списка — «•». */
export function plainMarkup(markup: string) {
  return markup
    .replace(/\r\n?/g, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\*\*|__/g, '')
    .split('\n')
    .map((line) =>
      line
        .replace(/^\s*#{1,6}\s*/, '')
        .replace(/^\s*[-*]\s+/, '• ')
        .trimEnd(),
    )
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

const width = (doc: Doc) => doc.page.width - MARGIN * 2
const bottom = (doc: Doc) => doc.page.height - MARGIN - FOOTER

/** Новая страница, если блок высотой height не помещается. */
function room(doc: Doc, height: number) {
  if (doc.y + height > bottom(doc)) doc.addPage()
}

function rule(doc: Doc, color = BORDER) {
  doc
    .moveTo(MARGIN, doc.y)
    .lineTo(MARGIN + width(doc), doc.y)
    .lineWidth(0.75)
    .strokeColor(color)
    .stroke()
}

function logo(doc: Doc, height: number, top: number) {
  try {
    doc.image(LOGO, MARGIN, top, { height })
  } catch {
    doc
      .font('semibold')
      .fontSize(height * 0.5)
      .fillColor(INK)
      .text('Лайн-Практик', MARGIN, top)
  }
}

export async function renderProgram(model: ProgramModel): Promise<Buffer> {
  const doc = new PDFDocument({
    size: 'A4',
    margins: { top: MARGIN, bottom: MARGIN, left: MARGIN, right: MARGIN },
    bufferPages: true,
    font: REGULAR,
    info: {
      Title: `Программа курса: ${model.title}`,
      Author: 'Учебный центр «Лайн-Практик»',
      Subject: 'Программа курса',
    },
  })
  doc.registerFont('regular', REGULAR)
  doc.registerFont('semibold', SEMIBOLD)
  const chunks: Buffer[] = []
  doc.on('data', (chunk: Buffer) => chunks.push(chunk))
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)
  })
  header(doc, model)
  // Следующие страницы — с небольшим логотипом: отдельный лист тоже узнаётся.
  doc.on('pageAdded', () => {
    logo(doc, LOGO_SMALL, MARGIN)
    doc.y = MARGIN + LOGO_SMALL + 16
    doc.x = MARGIN
  })
  intro(doc, model)
  table(doc, 'Коротко о курсе', model.facts)
  audience(doc, model)
  skills(doc, model)
  program(doc, model)
  table(doc, 'Ближайшие группы', model.launches)
  steps(doc, model)
  contacts(doc, model)
  footers(doc, model)
  doc.end()
  return done
}

function header(doc: Doc, model: ProgramModel) {
  const top = doc.y
  logo(doc, LOGO_HEIGHT, top)
  doc
    .font('regular')
    .fontSize(9)
    .fillColor(MUTED)
    .text(`Программа курса · ${model.date}`, MARGIN, top + LOGO_HEIGHT / 2 - 5, {
      width: width(doc),
      align: 'right',
    })
  doc.y = top + LOGO_HEIGHT + 10
  rule(doc)
  doc.moveDown(1.2)
}

function intro(doc: Doc, model: ProgramModel) {
  doc.font('regular').fontSize(9).fillColor(BRAND).text('ПРОГРАММА КУРСА', MARGIN, doc.y, {
    characterSpacing: 0.8,
  })
  doc.moveDown(0.3)
  doc
    .font('semibold')
    .fontSize(20)
    .fillColor(INK)
    .text(model.title, MARGIN, doc.y, { width: width(doc), lineGap: 1 })
  if (model.outcome) {
    doc.moveDown(0.3)
    doc
      .font('regular')
      .fontSize(11)
      .fillColor(MUTED)
      .text(model.outcome, { width: width(doc) })
  }
  doc.moveDown(0.9)
  if (model.banner) {
    const height = Math.round(width(doc) * BANNER_RATIO)
    try {
      room(doc, height)
      doc.image(model.banner, MARGIN, doc.y, { width: width(doc), height })
      doc.y += height + 14
    } catch {
      // Картинка не читается — документ без неё лучше, чем без документа.
    }
  }
  if (model.summary) {
    doc
      .font('regular')
      .fontSize(10.5)
      .fillColor(TEXT)
      .text(model.summary, MARGIN, doc.y, { width: width(doc), lineGap: 2 })
    doc.moveDown(0.4)
  }
  doc
    .font('regular')
    .fontSize(9)
    .fillColor(MUTED)
    .text(`Страница курса: ${model.url}`, MARGIN, doc.y, { width: width(doc), link: model.url })
  doc.moveDown(1.2)
}

function heading(doc: Doc, title: string) {
  room(doc, 70)
  doc.font('semibold').fontSize(13).fillColor(INK).text(title, MARGIN, doc.y)
  doc.moveDown(0.4)
}

/** Строка «название — значение» с линией снизу; длинные значения переносятся. */
function tableRow(doc: Doc, row: Row, size: number) {
  const nameWidth = Math.floor(width(doc) * NAME_SHARE)
  const valueLeft = MARGIN + nameWidth + GAP
  const valueWidth = width(doc) - nameWidth - GAP
  doc.fontSize(size)
  const height =
    Math.max(
      doc.font('regular').heightOfString(row.name, { width: nameWidth }),
      doc.font('regular').heightOfString(row.value, { width: valueWidth }),
    ) + 10
  room(doc, height)
  const top = doc.y + 5
  doc.font('regular').fillColor(MUTED).text(row.name, MARGIN, top, { width: nameWidth })
  doc.font('regular').fillColor(TEXT).text(row.value, valueLeft, top, { width: valueWidth })
  doc.y = top + height - 5
  rule(doc)
}

function table(doc: Doc, title: string, rows: Row[]) {
  if (!rows.length) return
  heading(doc, title)
  for (const row of rows) tableRow(doc, row, 9.5)
  doc.moveDown(1.2)
}

function audience(doc: Doc, model: ProgramModel) {
  if (!model.audience.length) return
  heading(doc, 'Для кого курс')
  for (const item of model.audience) {
    room(doc, 56)
    doc
      .font('semibold')
      .fontSize(10.5)
      .fillColor(TEXT)
      .text(item.title, MARGIN, doc.y, {
        width: width(doc),
      })
    if (item.text)
      doc
        .font('regular')
        .fontSize(10)
        .fillColor(MUTED)
        .text(item.text, MARGIN, doc.y + 2, { width: width(doc), lineGap: 1.5 })
    doc.moveDown(0.6)
  }
  doc.moveDown(0.6)
}

/** «Чему научитесь» — плашка с пунктами в две колонки. */
function skills(doc: Doc, model: ProgramModel) {
  if (!model.skills.length) return
  heading(doc, 'Чему научитесь')
  const columnWidth = (width(doc) - GAP * 3) / 2
  const half = Math.ceil(model.skills.length / 2)
  const columns = [model.skills.slice(0, half), model.skills.slice(half)]
  doc.font('regular').fontSize(10)
  const heights = columns.map((items) =>
    items.reduce((sum, item) => sum + doc.heightOfString(item, { width: columnWidth - 14 }) + 6, 0),
  )
  const height = Math.max(...heights) + GAP * 2
  room(doc, height)
  const top = doc.y
  doc.roundedRect(MARGIN, top, width(doc), height, 8).fillColor(SOFT).fill()
  columns.forEach((items, index) => {
    let y = top + GAP
    const left = MARGIN + GAP + index * (columnWidth + GAP)
    for (const item of items) {
      doc
        .circle(left + 3, y + 6, 2.5)
        .fillColor(BRAND)
        .fill()
      doc
        .font('regular')
        .fontSize(10)
        .fillColor(TEXT)
        .text(item, left + 14, y, { width: columnWidth - 14 })
      y = doc.y + 6
    }
  })
  doc.y = top + height
  doc.x = MARGIN
  doc.moveDown(1.4)
}

function program(doc: Doc, model: ProgramModel) {
  const plan = model.program
  if (!plan?.modules.length) {
    if (!model.text) return
    heading(doc, 'О курсе и программа')
    doc
      .font('regular')
      .fontSize(10)
      .fillColor(TEXT)
      .text(plainMarkup(model.text), MARGIN, doc.y, { width: width(doc), lineGap: 2 })
    doc.moveDown(1.2)
    return
  }
  if (plan.intro) {
    room(doc, 40)
    doc
      .font('regular')
      .fontSize(10.5)
      .fillColor(TEXT)
      .text(plainMarkup(plan.intro), MARGIN, doc.y, { width: width(doc), lineGap: 2 })
    doc.moveDown(1)
  }
  heading(doc, plan.title || 'Программа курса')
  const textLeft = MARGIN + 34
  const textWidth = width(doc) - 34
  for (const module of plan.modules) {
    const body = module.body ? plainMarkup(module.body) : ''
    doc.font('semibold').fontSize(11)
    const titleHeight = doc.heightOfString(module.title, { width: textWidth })
    room(doc, titleHeight + 40)
    const top = doc.y + 6
    doc
      .circle(MARGIN + 11, top + 7, 11)
      .fillColor(BRAND)
      .fill()
    doc
      .font('semibold')
      .fontSize(10)
      .fillColor('#ffffff')
      .text(String(module.number), MARGIN, top + 2, { width: 22, align: 'center' })
    doc
      .font('semibold')
      .fontSize(11)
      .fillColor(INK)
      .text(module.title, textLeft, top, { width: textWidth })
    if (module.subtitle)
      doc
        .font('regular')
        .fontSize(9.5)
        .fillColor(MUTED)
        .text(module.subtitle, textLeft, doc.y + 1, {
          width: textWidth,
        })
    if (body)
      doc
        .font('regular')
        .fontSize(10)
        .fillColor(TEXT)
        .text(body, textLeft, doc.y + 4, { width: textWidth, lineGap: 1.5 })
    doc.y += 10
    doc.x = MARGIN
    rule(doc)
  }
  if (plan.outro) {
    doc.moveDown(0.8)
    room(doc, 40)
    doc
      .font('regular')
      .fontSize(10.5)
      .fillColor(TEXT)
      .text(plainMarkup(plan.outro), MARGIN, doc.y, { width: width(doc), lineGap: 2 })
  }
  doc.moveDown(1.4)
}

function steps(doc: Doc, model: ProgramModel) {
  if (!model.howItWorks.length) return
  heading(doc, 'Как проходит обучение')
  model.howItWorks.forEach((step, index) => {
    room(doc, 40)
    doc
      .font('semibold')
      .fontSize(10.5)
      .fillColor(TEXT)
      .text(`${index + 1}. ${step.title}`, MARGIN, doc.y, { width: width(doc) })
    doc
      .font('regular')
      .fontSize(10)
      .fillColor(MUTED)
      .text(step.text, MARGIN + 14, doc.y + 2, { width: width(doc) - 14, lineGap: 1.5 })
    doc.moveDown(0.6)
  })
  doc.moveDown(0.8)
}

function contacts(doc: Doc, model: ProgramModel) {
  room(doc, 130)
  heading(doc, 'Записаться и задать вопросы')
  for (const row of model.contacts) tableRow(doc, row, 9.5)
  doc.moveDown(0.8)
  doc
    .font('regular')
    .fontSize(8.5)
    .fillColor(MUTED)
    .text(
      'Даты, цены и свободные места — на день выгрузки. Актуальное расписание и запись — на странице курса.',
      MARGIN,
      doc.y,
      { width: width(doc) },
    )
}

/** Внизу каждой страницы: курс, сайт и номер страницы. */
function footers(doc: Doc, model: ProgramModel) {
  const range = doc.bufferedPageRange()
  const name = model.title.length > 60 ? `${model.title.slice(0, 57)}…` : model.title
  for (let index = range.start; index < range.start + range.count; index++) {
    doc.switchToPage(index)
    const margin = doc.page.margins.bottom
    // Подвал ниже нижнего поля: без этого pdfkit сам перенёс бы строку на новую страницу.
    doc.page.margins.bottom = 0
    doc
      .font('regular')
      .fontSize(8)
      .fillColor(MUTED)
      .text(
        `${name} · l-p.kz · страница ${index + 1} из ${range.count}`,
        MARGIN,
        doc.page.height - MARGIN - 10,
        { width: width(doc), align: 'center', lineBreak: false },
      )
    doc.page.margins.bottom = margin
  }
}
