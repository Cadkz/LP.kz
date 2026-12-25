import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * «Как проходит обучение» человеческим языком (владелец, 25.12.2026: прежний текст — «почти
 * по-человечески»). Факты те же: онлайн с тренером, очно по запросу и для компаний, задания между
 * занятиями, записи, помощь с установкой программы. Порядок — как у ученика: до старта, занятие,
 * практика, запись. Поправили хоть один заголовок в админке — ничего не трогаем.
 */
const STEPS: [before: string, title: string, text: string][] = [
  [
    'Занятия с тренером вживую',
    'Готовим компьютер',
    'До первого занятия поможем установить программу и проверим, что всё работает. От вас — компьютер и интернет.',
  ],
  [
    'Практика на каждом занятии',
    'Повторяете за тренером',
    'Занятия идут онлайн, вживую. Тренер работает на своём экране, вы делаете то же на своём и сразу задаёте вопросы. Очно — по запросу и для компаний.',
  ],
  [
    'Записи занятий',
    'Пробуете сами',
    'После занятия — задание. Не получилось — разберёте с тренером в следующий раз.',
  ],
  [
    'Что нужно от вас',
    'Смотрите запись',
    'Записываем каждое занятие. Пропустили или подзабыли тему — пересмотрите, когда удобно.',
  ],
]

/** Первый раздел программы назывался именем самого курса. */
const INTERIOR = {
  slug: 'autodesk-revit-dizayn-interera',
  from: 'Autodesk Revit Architecture – Дизайн Интерьера',
  to: 'Введение в Revit',
}

/** Подписи к картинкам, которых в описании нет: «Вентиляций в 3D», «3D модель системы:». */
const NO_PICTURES = 'Пример модели, построенной во время курса'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  const { rows } = await db.execute(
    sql`select l.id, l.title from course_page_how_it_works_locales l
        join course_page_how_it_works s on s.id = l._parent_id
        where l._locale = 'ru' order by s._order`,
  )
  const same = rows.length === STEPS.length && rows.every((row, i) => row.title === STEPS[i]?.[0])
  if (same)
    for (const [i, row] of rows.entries())
      await db.execute(
        sql`update course_page_how_it_works_locales set title = ${STEPS[i]?.[1]}, text = ${STEPS[i]?.[2]} where id = ${row.id}`,
      )
  await db.execute(
    sql`update courses_locales l set description = replace(l.description, ${INTERIOR.from}, ${INTERIOR.to})
        from courses c where c.id = l._parent_id and c.slug = ${INTERIOR.slug} and l._locale = 'ru'`,
  )
  await db.execute(
    sql`update courses_locales set description = rtrim(left(description, strpos(description, ${NO_PICTURES}) - 1))
        where _locale = 'ru' and strpos(description, ${NO_PICTURES}) > 0 and strpos(description, '![') = 0`,
  )
}

/** Прежние тексты — в 20261204_102450 и 20261225_080000; не возвращаем. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
