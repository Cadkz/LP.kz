import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * Битые ссылки в текстах со старого сайта (проверка 17.12.2026). Меняется только сам адрес, слова
 * остаются; нет такого адреса в тексте — ничего не происходит.
 * - лендинги прошедших вебинаров на edu.l-p.kz удалены (404) → расписание;
 * - адреса без имени сайта и на старый сайт → страницы этих курсов на новом;
 * - «Задать вопрос» у Revit Structure открывал чат cad.kz → форма вопроса учебному центру.
 */
const LINKS: [from: string, to: string][] = [
  ['http://edu.l-p.kz/dynamo_revit?utm_medium=site', '/schedule'],
  ['http://edu.l-p.kz/semeistva_revit?utm_medium=site', '/schedule'],
  ['http://edu.l-p.kz/revit_2027', '/schedule'],
  ['http://edu.l-p.kz/web_revit_ai', '/schedule'],
  ['http://edu.l-p.kz/web_revit_prom', '/schedule'],
  ['http://edu.l-p.kz/web_building_inspection', '/schedule'],
  [
    'http://courses/detail.php?ID=3761',
    '/courses/ekspress-razrabotka-proektov-organizacii-stroitelstva',
  ],
  [
    'https://l-p.kz/courses/detail.php?bitrix_include_areas=Y&ID=2689',
    '/courses/bim-menedzhment-nachalnyy-uroven',
  ],
  ['https://cadkz.bitrix24.kz/online/chat', '/request?kind=question'],
]

export async function up({ db }: MigrateUpArgs): Promise<void> {
  for (const [from, to] of LINKS) {
    // «](адрес)» — ссылка в разметке сайта: другие упоминания адреса не трогаем.
    const before = `](${from})`
    const after = `](${to})`
    await db.execute(
      sql`update courses_locales set description = replace(description, ${before}, ${after}) where strpos(description, ${before}) > 0`,
    )
    await db.execute(
      sql`update publications_locales set body = replace(body, ${before}, ${after}) where strpos(body, ${before}) > 0`,
    )
  }
  // Картинка сертификата со старого сайта не перенесена (404): слова остаются, ссылки нет.
  await db.execute(
    sql`update courses_locales set description = regexp_replace(description, ${'\\[([^\\]]*)\\]\\(/JPG/Page2\\.jpg\\)'}, ${'\\1'}, 'g') where strpos(description, '/JPG/Page2.jpg') > 0`,
  )
}

/** Прежние адреса не работали — возвращать нечего. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
