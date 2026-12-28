import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * UX-аудит, пачка 4 (28.12.2026). № 16: новость о тестовой версии сайта снята с публикации — в админке
 * остаётся черновиком. № 35: ссылки «оставьте заявку» в текстах страниц ведут на «Компаниям», а не
 * сразу на форму. Остальной текст не меняется.
 */
const NEWS = 'novyy-sayt-uchebnogo-tsentra-testovaya-versiya'
const FROM = '(/request?kind=corporate)'
const TO = '(/companies)'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`update publications set status = 'draft' where slug = ${NEWS}`)
  await db.execute(
    sql`update pages_locales set body = replace(body, ${FROM}, ${TO})
        where position(${FROM} in body) > 0`,
  )
}

/** Прежние адреса продолжают работать (перенаправление) — возвращать нечего. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
