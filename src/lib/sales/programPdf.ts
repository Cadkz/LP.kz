import path from 'node:path'
import PDFDocument from 'pdfkit'
import type { Program } from '@/domain/courseProgram.mjs'

/**
 * Программа курса PDF (GROWTH 9, 14.12.2026) — лид-магнит «Скачать программу курса»: логотип,
 * название, коротко о курсе, чему научитесь, ближайшая группа, модули программы, контакты. Шрифт
 * и цвета — как у счёта (src/lib/invoicePdf.ts).
 */

const ASSETS = path.join(process.cwd(), 'src/assets')
const REGULAR = path.join(ASSETS, 'fonts/GolosText-Regular.ttf')
const SEMIBOLD = path.join(ASSETS, 'fonts/GolosText-SemiBold.ttf')
const LOGO = path.join(ASSETS, 'brand/lp-logo-pdf.png')

/** --color-text, --color-text-muted, --color-accent. */
const TEXT = '#2e2727'
const MUTED = '#6f6461'
const ACCENT = '#c62f32'
const MARGIN = 48
const LOGO_HEIGHT = 34

export type ProgramModel = {
  title: string
  summary: string | null
  duration: string | null
  skills: string[]
  next: string | null
  program: Program | null
  /** Описание целиком, если программа не разбилась на модули. */
  text: string | null
  phone: string | null
  url: string
}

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

type Doc = PDFKit.PDFDocument

function heading(doc: Doc, text: string) {
  doc.moveDown(0.8)
  doc.font('semibold').fontSize(13).fillColor(TEXT).text(text)
  doc.moveDown(0.3)
}

function paragraph(doc: Doc, text: string, color = TEXT) {
  doc.font('regular').fontSize(10.5).fillColor(color).text(text, { lineGap: 2 })
}

export async function renderProgram(model: ProgramModel): Promise<Buffer> {
  const doc = new PDFDocument({
    size: 'A4',
    margins: { top: MARGIN, bottom: MARGIN, left: MARGIN, right: MARGIN },
    font: REGULAR,
    info: { Title: `Программа курса: ${model.title}`, Author: 'Лайн-Практик' },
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
    doc.font('semibold').fontSize(16).fillColor(TEXT).text('Лайн-Практик', MARGIN, MARGIN)
  }
  doc.y = MARGIN + LOGO_HEIGHT + 24
  doc.font('regular').fontSize(10).fillColor(ACCENT).text('ПРОГРАММА КУРСА')
  doc.moveDown(0.2)
  doc.font('semibold').fontSize(20).fillColor(TEXT).text(model.title, { lineGap: 2 })
  const facts = [model.duration, model.next].filter(Boolean).join(' · ')
  if (facts) {
    doc.moveDown(0.3)
    paragraph(doc, facts, MUTED)
  }
  if (model.summary) {
    doc.moveDown(0.6)
    paragraph(doc, model.summary)
  }
  if (model.skills.length) {
    heading(doc, 'Чему научитесь')
    for (const skill of model.skills) paragraph(doc, `• ${skill}`)
  }
  const program = model.program
  if (program?.modules.length) {
    if (program.intro) {
      doc.moveDown(0.6)
      paragraph(doc, plainMarkup(program.intro))
    }
    heading(doc, program.title || 'Программа курса')
    for (const module of program.modules) {
      doc.moveDown(0.4)
      doc
        .font('semibold')
        .fontSize(11)
        .fillColor(TEXT)
        .text(`${module.number}. ${module.title}${module.subtitle ? ` — ${module.subtitle}` : ''}`)
      if (module.body) paragraph(doc, plainMarkup(module.body), MUTED)
    }
    if (program.outro) {
      doc.moveDown(0.6)
      paragraph(doc, plainMarkup(program.outro))
    }
  } else if (model.text) {
    heading(doc, 'О курсе и программа')
    paragraph(doc, plainMarkup(model.text))
  }
  doc.moveDown(1.2)
  doc.font('semibold').fontSize(11).fillColor(TEXT).text('Записаться и задать вопросы')
  paragraph(
    doc,
    [`Страница курса: ${model.url}`, model.phone ? `Телефон, WhatsApp: ${model.phone}` : '']
      .filter(Boolean)
      .join('\n'),
  )
  doc.end()
  return done
}
