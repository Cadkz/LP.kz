import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * Лицензии и версии программ (владелец и центр, 28.12.2026). Центр даёт лицензию на время обучения на
 * всех курсах, где работают в программе (кроме теоретических). Поэтому требования «Revit 2020 или
 * новее» сняты, вместо них — лицензия на время обучения; старые версии AutoCAD из текстов убраны, как и
 * версии в названиях двух курсов (Artec Studio 20, SCAD Office v23). «2027» в названиях остаётся, темы
 * программ не меняются. Тексты, которые уже поправили в админке, не трогаем.
 */
const STEP = {
  title: 'Готовим компьютер',
  from: 'До первого занятия поможем установить программу и проверим, что всё работает. От вас — компьютер и интернет.',
  to: 'До первого занятия дадим лицензию на время обучения, поможем установить программу и проверим, что всё работает. От вас — компьютер и интернет.',
}

const FAQ = {
  question: 'Нужна ли своя лицензия программы?',
  from: 'Для учёбы подойдёт учебная или пробная версия. Перед стартом менеджер подскажет, какую версию установить, и поможет проверить, что всё работает.',
  to: 'Нет. Если на курсе работают в программе, лицензию на время обучения даём мы. Поможем установить программу и проверим, что всё работает. Лицензия действует только на время обучения: чтобы работать в программе после курса, понадобится своя.',
}

const REVIT = [
  'autodesk-revit-mep-ov-vk-2027',
  'autodesk-revit-structure-2027',
  'autodesk-revit-arhitekturnye-interery',
  'revit-modelirovanie-arhitekturnogo-konstruktivnogo-razdelov',
  'revit-modelirovanie-arhitekturnyh-konstruktivnyh-inzhenernyh',
  'revit-modelirovanie-inzhenernyh-razdelov-oblakam-tochek',
  'specialnyy-revit-metallicheskie-konstrukcii',
  'specialnyy-revit-proektirovanie-konstrukciy-lep',
]
const AUTOCAD = [
  'autocad-osnovy-raboty',
  'autocad-rasshirennye-vozmozhnosti',
  'autocad-3d-modelirovanie-vizualizaciya',
]
const ARTEC = '3d-skanirovanie-artec-leo-obrabotka-dannyh-artec-studio-20'
const SCAD = 'formirovanie-raschetnyh-shem-analiz-rezultatov-rascheta'

type Edit = [from: RegExp, to: string]

const REVIT_EDITS: Edit[] = [
  [
    /Что нужно заранее: Autodesk Revit 20\d\d или новее\.\nДадим для работы: шаблоны и семейства\./g,
    '**Дадим для работы:** шаблоны, семейства и лицензию Autodesk Revit на время обучения.',
  ],
  [
    /\*\*Что нужно заранее:\*\* Autodesk Revit 20\d\d или новее\./g,
    '**Дадим для работы:** лицензию Autodesk Revit на время обучения.',
  ],
  [
    /Для прохождения курса требуется Autodesk Revit 20\d\d или выше\.?/g,
    'На время обучения даём лицензию Autodesk Revit.',
  ],
]
const AUTOCAD_EDITS: Edit[] = [
  [/ Занимаемся в AutoCAD 20\d\d\./g, ''],
  [/AutoCAD 20(?:22|25)/g, 'AutoCAD'],
]

const EDITS: [slugs: string[], edits: Edit[]][] = [
  [REVIT, REVIT_EDITS],
  [AUTOCAD, AUTOCAD_EDITS],
  [[ARTEC], [[/Artec Studio 20(?!\d)/g, 'Artec Studio']]],
  [[SCAD], [[/SCAD Office v23/g, 'SCAD Office']]],
]

const FIELDS = ['title', 'summary', 'outcome', 'about', 'description'] as const

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(
    sql`update course_page_how_it_works_locales set text = ${STEP.to}
        where _locale = 'ru' and title = ${STEP.title} and text = ${STEP.from}`,
  )
  await db.execute(
    sql`update course_page_faq_locales set answer = ${FAQ.to}
        where _locale = 'ru' and question = ${FAQ.question} and answer = ${FAQ.from}`,
  )
  for (const [slugs, edits] of EDITS)
    for (const slug of slugs) {
      const { rows } = await db.execute(
        sql`select l.id, l.title, l.summary, l.outcome, l.about, l.description
            from courses_locales l join courses c on c.id = l._parent_id
            where c.slug = ${slug} and l._locale = 'ru'`,
      )
      const row = rows[0]
      if (!row) continue
      for (const field of FIELDS) {
        const before = row[field]
        if (typeof before !== 'string') continue
        const after = edits.reduce((text, [from, to]) => text.replace(from, to), before)
        if (after !== before)
          await db.execute(
            sql`update courses_locales set ${sql.identifier(field)} = ${after} where id = ${row.id}`,
          )
      }
    }
  await db.execute(
    sql`update courses_audience_locales
        set text = regexp_replace(text, ' Нужен Revit 20[0-9]{2} или новее[.]', '')
        where _locale = 'ru' and text like '%Нужен Revit 20%'`,
  )
}

/** Прежние тексты не возвращаем. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
