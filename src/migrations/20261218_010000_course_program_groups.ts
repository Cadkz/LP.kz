import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * 1. «Civil 3D. Генплан»: программа была списком из 70 пунктов подряд, хотя среди них стоят названия
 *    разделов («Поверхности», «Вертикальная планировка»…). Разделы становятся заголовками, остальное —
 *    их пунктами; слова и порядок не меняются. Программу уже правили в админке — не трогаем.
 * 2. Короткие описания, обрезанные при переносе со старого сайта ровно на 400 знаках посреди слова:
 *    оставляем до последнего законченного предложения.
 */
const GROUPS = [1, 9, 19, 25, 30, 37, 43, 51, 53, 57, 59, 65]

export function groupGenplan(markup: string): string | null {
  const lines = markup.split('\n')
  const items = lines.flatMap((line, i) => {
    const match = /^(\d+)\. (.+?)\s*$/.exec(line)
    return match ? [{ i, number: Number(match[1]), title: match[2] ?? '' }] : []
  })
  const first = items[0]
  if (!first || items.length !== 70 || first.title !== 'Обзорное занятие') return null
  if (items.some((item, n) => item.number !== n + 1 || item.i !== first.i + n)) return null
  const program = items.map(({ number, title }) =>
    GROUPS.includes(number)
      ? `${number === 1 ? '' : '\n'}### ${GROUPS.indexOf(number) + 1}. ${title.replace(/\.$/, '')}\n`
      : `- ${title}`,
  )
  return [...lines.slice(0, first.i), ...program, ...lines.slice(first.i + 70)].join('\n')
}

export function wholeSentences(text: string): string | null {
  if (text.length < 395 || /[.!?…»)]\s*$/.test(text)) return null
  const end = Math.max(text.lastIndexOf('. '), text.lastIndexOf('! '), text.lastIndexOf('.\n'))
  return end > 60 ? text.slice(0, end + 1) : `${text.slice(0, text.lastIndexOf(' '))}…`
}

export async function up({ db }: MigrateUpArgs): Promise<void> {
  const genplan = await db.execute(sql`
    SELECT l."id", l."description" FROM "courses_locales" l
    JOIN "courses" c ON c."id" = l."_parent_id"
    WHERE c."slug" = 'civil-3d-genplan' AND l."_locale" = 'ru'`)
  const course = genplan.rows[0]
  const grouped = course ? groupGenplan(String(course.description ?? '')) : null
  if (course && grouped)
    await db.execute(
      sql`UPDATE "courses_locales" SET "description" = ${grouped} WHERE "id" = ${course.id}`,
    )

  const cut = await db.execute(
    sql`SELECT "id", "summary" FROM "courses_locales" WHERE length("summary") >= 395`,
  )
  for (const row of cut.rows) {
    const text = wholeSentences(String(row.summary ?? ''))
    if (text)
      await db.execute(sql`UPDATE "courses_locales" SET "summary" = ${text} WHERE "id" = ${row.id}`)
  }
}

export async function down(_args: MigrateDownArgs): Promise<void> {}
