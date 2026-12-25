import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * Формат групп в текстах сайта (аудит 25.12.2026, № 3; согласовано владельцем): группы занимаются
 * онлайн, очно — по запросу и для компаний; слово Zoom в подписях не пишем. Меняется только эта
 * фраза и только если она стоит как была: поправленное в админке не трогаем.
 */
const PAGES: [from: string, to: string][] = [
  [
    '- Занятия ведёт тренер-практик вживую: в учебном классе в Астане или онлайн в Zoom. Есть',
    '- Занятия ведёт тренер-практик вживую онлайн. Очно, в классе в Астане, — по запросу и для компаний. Есть',
  ],
  ['в нашем классе, в Zoom или у вас в офисе', 'онлайн, в нашем классе или у вас в офисе'],
  [
    '- Курсы по программе экзамена — в нашем [каталоге](/courses): в центре в Астане и онлайн в Zoom.',
    '- Курсы по программе экзамена — в нашем [каталоге](/courses): онлайн с тренером, очно — по запросу и для компаний.',
  ],
]

const STEP: [from: string, to: string] = [
  'Онлайн — в Zoom, очно — в учебном центре в Астане. Тренер',
  'Группы занимаются онлайн, очно — по запросу и для компаний. Тренер',
]

const FOOTER: [from: string, to: string] = [
  '— в центре, онлайн и в корпоративных группах.',
  '— онлайн, а по запросу и для компаний — очно.',
]

export async function up({ db }: MigrateUpArgs): Promise<void> {
  for (const [from, to] of PAGES)
    await db.execute(
      sql`update pages_locales set body = replace(body, ${from}, ${to}) where strpos(body, ${from}) > 0`,
    )
  await db.execute(
    sql`update course_page_how_it_works_locales set text = replace(text, ${STEP[0]}, ${STEP[1]}) where strpos(text, ${STEP[0]}) > 0`,
  )
  await db.execute(
    sql`update site_settings_locales set footer_text = replace(footer_text, ${FOOTER[0]}, ${FOOTER[1]}) where strpos(footer_text, ${FOOTER[0]}) > 0`,
  )
}

/** Прежние слова обещали очные группы, которых нет, — не возвращаем. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
