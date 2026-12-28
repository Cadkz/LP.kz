import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * Версии в названиях двух курсов возвращены (центр, 28.12.2026: от версии зависят функции, а с ними и
 * программа курса; сменится — поправят вручную). Как на старом l-p.kz (ID=3642 и ID=3302): у Artec
 * «20» стояло везде, где названа Artec Studio, у SCAD «v23» — только в названии. Требования к версиям
 * у остальных курсов не возвращаются: лицензию на время обучения даёт центр.
 */
const ARTEC = '3d-skanirovanie-artec-leo-obrabotka-dannyh-artec-studio-20'
const SCAD = 'formirovanie-raschetnyh-shem-analiz-rezultatov-rascheta'
const FIELDS = ['title', 'summary', 'outcome', 'about', 'description'] as const

export async function up({ db }: MigrateUpArgs): Promise<void> {
  for (const field of FIELDS)
    await db.execute(
      sql`update courses_locales l
          set ${sql.identifier(field)} =
            regexp_replace(l.${sql.identifier(field)}, 'Artec Studio(?! 20)', 'Artec Studio 20', 'g')
          from courses c
          where c.id = l._parent_id and c.slug = ${ARTEC} and l._locale = 'ru'
            and l.${sql.identifier(field)} is not null`,
    )
  await db.execute(
    sql`update courses_locales l
        set title = regexp_replace(l.title, 'SCAD Office(?! v23)', 'SCAD Office v23')
        from courses c
        where c.id = l._parent_id and c.slug = ${SCAD} and l._locale = 'ru'`,
  )
}

/** Убирать версии снова не нужно. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
