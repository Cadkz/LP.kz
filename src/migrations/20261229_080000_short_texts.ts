import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * Короче о центре и о формате занятий (владелец, 29.12.2026): в подвале — одна фраза; «вживую онлайн» и
 * «очно, в классе в Астане» — просто «онлайн» и «очно». Условие «очно — по запросу» остаётся на странице
 * курса, где человек выбирает группу. Меняются только эти фразы; поправленное в админке не трогаем.
 */
const PAGES: [from: string, to: string][] = [
  [
    'Занятия ведёт тренер-практик вживую онлайн. Очно, в классе в Астане, — по запросу и для компаний.',
    'Занятия ведёт тренер-практик, онлайн или очно.',
  ],
  ['онлайн, в нашем классе или у вас в офисе', 'онлайн, у нас или у вас в офисе'],
  ['онлайн с тренером, очно — по запросу и для компаний.', 'с тренером, онлайн или очно.'],
]

const STEPS: [from: string, to: string][] = [
  ['Занятия идут онлайн, вживую.', 'Занятия идут онлайн.'],
  ['Очно — по запросу и для компаний.', 'Очно — по запросу.'],
]

const FOOTER: [from: string, to: string] = [
  'Авторизованный учебный центр Autodesk в Астане с 2006 года. Курсы для проектировщиков, инженеров и бухгалтеров — онлайн, а по запросу и для компаний — очно.',
  'Авторизованный учебный центр Autodesk, основанный в 2006 году.',
]

export async function up({ db }: MigrateUpArgs): Promise<void> {
  for (const [from, to] of PAGES)
    await db.execute(
      sql`update pages_locales l set body = replace(l.body, ${from}, ${to})
          from pages p
          where p.id = l._parent_id and p.slug in ('about', 'certification') and strpos(l.body, ${from}) > 0`,
    )
  for (const [from, to] of STEPS)
    await db.execute(
      sql`update course_page_how_it_works_locales set text = replace(text, ${from}, ${to}) where strpos(text, ${from}) > 0`,
    )
  await db.execute(
    sql`update site_settings_locales set footer_text = replace(footer_text, ${FOOTER[0]}, ${FOOTER[1]}) where strpos(footer_text, ${FOOTER[0]}) > 0`,
  )
}

/** Прежние длинные фразы не возвращаем. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
