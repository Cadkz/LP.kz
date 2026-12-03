import path from 'node:path'
import PDFDocument from 'pdfkit'
import type { InvoiceModel } from '@/domain/invoice.mjs'

/**
 * Вёрстка счёта на оплату (что в нём — src/domain/invoice.mjs) по привычной в Казахстане форме:
 * банковские реквизиты таблицей, поставщик и покупатель, строки, итог, сумма прописью, подпись.
 * A4, шрифт Golos Text TTF (src/assets/fonts), цвета — значения токенов сайта: в PDF нет CSS.
 */

const ASSETS = path.join(process.cwd(), 'src/assets')
const REGULAR = path.join(ASSETS, 'fonts/GolosText-Regular.ttf')
const SEMIBOLD = path.join(ASSETS, 'fonts/GolosText-SemiBold.ttf')
const LOGO = path.join(ASSETS, 'brand/lp-logo-pdf.png')

/** --color-text, --color-text-muted, --color-ink, --color-accent. */
const TEXT = '#2e2727'
const MUTED = '#6f6461'
const LINE = '#473c3c'
const ACCENT = '#c62f32'

const MARGIN = 42
const LOGO_HEIGHT = 34
const PAD = 4

type Doc = PDFKit.PDFDocument

const width = (doc: Doc) => doc.page.width - MARGIN * 2

/** Ячейка таблицы: рамка и текст с отступом. Возвращает высоту текста с отступами. */
function cellHeight(doc: Doc, text: string, w: number, font: string, size: number) {
  return (
    doc
      .font(font)
      .fontSize(size)
      .heightOfString(text, { width: w - PAD * 2 }) +
    PAD * 2
  )
}

type Cell = {
  text: string
  w: number
  font?: 'regular' | 'semibold'
  size?: number
  align?: 'left' | 'right' | 'center'
}

/** Строка таблицы с рамками; высота — по самой высокой ячейке. */
function row(doc: Doc, cells: Cell[], minHeight = 0) {
  const top = doc.y
  const height = Math.max(
    minHeight,
    ...cells.map((c) => cellHeight(doc, c.text, c.w, c.font ?? 'regular', c.size ?? 8.5)),
  )
  let x = MARGIN
  for (const cell of cells) {
    doc.lineWidth(0.6).strokeColor(LINE).rect(x, top, cell.w, height).stroke()
    doc
      .font(cell.font ?? 'regular')
      .fontSize(cell.size ?? 8.5)
      .fillColor(TEXT)
      .text(cell.text, x + PAD, top + PAD, { width: cell.w - PAD * 2, align: cell.align ?? 'left' })
    x += cell.w
  }
  doc.y = top + height
}

function bankTable(doc: Doc, model: InvoiceModel) {
  const w = width(doc)
  const [a, b, c] = [
    Math.round(w * 0.56),
    Math.round(w * 0.3),
    w - Math.round(w * 0.56) - Math.round(w * 0.3),
  ]
  row(doc, [
    { text: `Бенефициар:\n${model.bank.beneficiary}`, w: a, font: 'semibold' },
    { text: `ИИК\n${model.bank.iik}`, w: b, font: 'semibold' },
    { text: `Кбе\n${model.bank.kbe}`, w: c, font: 'semibold', align: 'center' },
  ])
  row(doc, [
    { text: `Банк бенефициара:\n${model.bank.bank}`, w: a },
    { text: `БИК\n${model.bank.bik}`, w: b },
    { text: `Код назначения платежа\n${model.bank.knp || ''}`, w: c, size: 7, align: 'center' },
  ])
}

/** «Поставщик: …» — подпись слева, значение с переносом справа. */
function party(doc: Doc, label: string, value: string) {
  const labelWidth = 80
  const top = doc.y
  doc.font('regular').fontSize(9).fillColor(MUTED).text(label, MARGIN, top, { width: labelWidth })
  doc
    .font('semibold')
    .fontSize(9)
    .fillColor(TEXT)
    .text(value, MARGIN + labelWidth, top, { width: width(doc) - labelWidth })
  doc.moveDown(0.5)
}

function items(doc: Doc, model: InvoiceModel) {
  const w = width(doc)
  const cols = [24, 0, 46, 36, 76, 82]
  cols[1] = w - cols.reduce((sum, n) => sum + n, 0)
  const head = ['№', 'Наименование', 'Кол-во', 'Ед.', 'Цена', 'Сумма']
  row(
    doc,
    head.map((text, i) => ({ text, w: cols[i] ?? 0, font: 'semibold', align: 'center' })),
  )
  for (const item of model.rows)
    row(doc, [
      { text: String(item.index), w: cols[0] ?? 0, align: 'center' },
      { text: item.name, w: cols[1] ?? 0 },
      { text: String(item.quantity), w: cols[2] ?? 0, align: 'right' },
      { text: item.unit, w: cols[3] ?? 0, align: 'center' },
      { text: item.price, w: cols[4] ?? 0, align: 'right' },
      { text: item.amount, w: cols[5] ?? 0, align: 'right' },
    ])
}

/** Итог справа: «Итого:», НДС. */
function totals(doc: Doc, model: InvoiceModel) {
  doc.moveDown(0.6)
  const opts = { width: width(doc), align: 'right' as const }
  doc
    .font('semibold')
    .fontSize(10)
    .fillColor(TEXT)
    .text(`Итого: ${model.total}`, MARGIN, doc.y, opts)
  doc
    .font('regular')
    .fontSize(9)
    .text(model.vat, MARGIN, doc.y + 2, opts)
  doc.moveDown(0.8)
  doc.font('regular').fontSize(9).fillColor(TEXT).text(model.summary, MARGIN, doc.y)
  doc
    .font('semibold')
    .fontSize(9.5)
    .text(model.words, MARGIN, doc.y + 2, { width: width(doc) })
  if (model.note) {
    doc.moveDown(0.6)
    doc
      .font('regular')
      .fontSize(8)
      .fillColor(MUTED)
      .text(model.note, MARGIN, doc.y, { width: width(doc) })
  }
}

function signature(doc: Doc, model: InvoiceModel) {
  doc.moveDown(1.2)
  doc
    .moveTo(MARGIN, doc.y)
    .lineTo(MARGIN + width(doc), doc.y)
    .lineWidth(1)
    .strokeColor(LINE)
    .stroke()
  doc.moveDown(1.4)
  doc
    .font('regular')
    .fontSize(9.5)
    .fillColor(TEXT)
    .text(`Исполнитель  ____________________  / ${model.director} /`, MARGIN, doc.y)
}

/** Пометка образца на тестовой копии: такой счёт нельзя принять за настоящий. */
function sampleMark(doc: Doc) {
  doc.save()
  doc.rotate(-30, { origin: [doc.page.width / 2, doc.page.height / 2] })
  doc
    .font('semibold')
    .fontSize(64)
    .fillColor(ACCENT)
    .opacity(0.12)
    .text('ОБРАЗЕЦ', 0, doc.page.height / 2 - 40, { width: doc.page.width, align: 'center' })
  doc.restore()
  doc
    .font('semibold')
    .fontSize(9)
    .fillColor(ACCENT)
    .text('Образец с тестовой копии сайта — не для оплаты', MARGIN, MARGIN + LOGO_HEIGHT + 6, {
      width: width(doc),
      align: 'right',
    })
}

/** PDF целиком в память: одна страница. */
export function renderInvoice(model: InvoiceModel): Promise<Buffer> {
  const doc = new PDFDocument({
    size: 'A4',
    margins: { top: MARGIN, bottom: MARGIN, left: MARGIN, right: MARGIN },
    font: REGULAR,
    info: { Title: model.title, Author: 'Лайн-Практик', Subject: 'Счёт на оплату' },
  })
  doc.registerFont('regular', REGULAR)
  doc.registerFont('semibold', SEMIBOLD)
  const chunks: Buffer[] = []
  doc.on('data', (chunk: Buffer) => chunks.push(chunk))
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)
  })
  try {
    doc.image(LOGO, MARGIN, MARGIN, { height: LOGO_HEIGHT })
  } catch {
    doc.font('semibold').fontSize(16).fillColor(LINE).text('Лайн-Практик', MARGIN, MARGIN)
  }
  if (model.sample) sampleMark(doc)
  doc.y = MARGIN + LOGO_HEIGHT + 22
  bankTable(doc, model)
  doc.moveDown(1.2)
  doc
    .font('semibold')
    .fontSize(14)
    .fillColor(TEXT)
    .text(model.title, MARGIN, doc.y, { width: width(doc) })
  doc.moveDown(0.3)
  doc
    .moveTo(MARGIN, doc.y)
    .lineTo(MARGIN + width(doc), doc.y)
    .lineWidth(1.2)
    .strokeColor(LINE)
    .stroke()
  doc.moveDown(0.8)
  party(doc, 'Поставщик:', model.supplier)
  party(doc, 'Покупатель:', model.buyer)
  party(doc, 'Договор:', model.contract)
  doc.moveDown(0.4)
  items(doc, model)
  totals(doc, model)
  signature(doc, model)
  doc.end()
  return done
}
