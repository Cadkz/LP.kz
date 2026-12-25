import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * Названия к одному виду (UX-аудит № 21, 25.12.2026): SCAD Office, nanoCAD, BIM-менеджмент, 3ds Max,
 * V-Ray; прямые кавычки в названиях — «ёлочками». «BIM-manager» не трогаем: это другой курс. Адреса
 * страниц и связь с таблицей расписания не меняются (она сравнивает слова без регистра и знаков).
 */
const TITLES: Record<string, [from: string, to: string]> = {
  'tektonicheskie-dvizheniya-deformacii-gornyh-porod': [
    'Онлайн курс "Тектонические движения и деформации горных пород"',
    'Онлайн курс «Тектонические движения и деформации горных пород»',
  ],
  'osnovy-3ds-max': ['Онлайн курс "Основы 3Ds MAX"', 'Онлайн курс «Основы 3ds Max»'],
  'ot-razrabotchika-zapisi-platforma-nanocad-modul-spds': [
    'Онлайн курс от разработчика в записи "Платформа nanoCAD. Модуль "СПДС"',
    'Онлайн курс от разработчика в записи «Платформа nanoCAD. Модуль «СПДС»»',
  ],
  'ot-razrabotchika-zapisi-platforma-nanocad-osnovy-3d': [
    'Онлайн курс от разработчика в записи "Платформа nanoCAD. Основы 3D-моделирования"',
    'Онлайн курс от разработчика в записи «Платформа nanoCAD. Основы 3D-моделирования»',
  ],
  'ot-razrabotchika-zapisi-nanocad-bim-sks-bazovyy': [
    'Онлайн курс от разработчика в записи "NanoCAD BIM СКС. Базовый курс"',
    'Онлайн курс от разработчика в записи «nanoCAD BIM СКС. Базовый курс»',
  ],
  'ot-razrabotchika-zapisi-nanocad-bim-konstrukcii': [
    'Онлайн курс от разработчика в записи "NanoCAD BIM Конструкции"',
    'Онлайн курс от разработчика в записи «nanoCAD BIM Конструкции»',
  ],
  'ot-razrabotchika-zapisi-platforma-nanocad-bazovyy': [
    'Онлайн курс от разработчика в записи "Платформа nanoCAD. Базовый курс"',
    'Онлайн курс от разработчика в записи «Платформа nanoCAD. Базовый курс»',
  ],
  'ot-razrabotchika-zapisi-platforma-nanocad-modul-mehanika': [
    'Онлайн курс от разработчика в записи "Платформа nanoCAD. Модуль "Механика"',
    'Онлайн курс от разработчика в записи «Платформа nanoCAD. Модуль «Механика»»',
  ],
  'ot-razrabotchika-zapisi-platforma-nanocad-avtomatizaciya': [
    'Онлайн курс от разработчика в записи "Платформа nanoCAD. Автоматизация в проектировании"',
    'Онлайн курс от разработчика в записи «Платформа nanoCAD. Автоматизация в проектировании»',
  ],
  'ot-razrabotchika-zapisi-nanocad-bim-ops': [
    'Онлайн курс от разработчика в записи "nanoCAD BIM ОПС"',
    'Онлайн курс от разработчика в записи «nanoCAD BIM ОПС»',
  ],
  'vizualizaciya-3ds-max-v-ray-ispolzovaniem-unreal-engine-5': [
    'Курс визуализация в 3Ds max + V ray с использованием Unreal Engine 5',
    'Курс «Визуализация в 3ds Max + V-Ray с использованием Unreal Engine 5»',
  ],
  'bim-menedzhment-uglublennyy': [
    'Курс BIM менеджмент. Углубленный курс',
    'Курс BIM-менеджмент. Углубленный курс',
  ],
  'bim-menedzhment-nachalnyy-uroven': [
    'Курс BIM менеджмент. Начальный уровень',
    'Курс BIM-менеджмент. Начальный уровень',
  ],
  'platforma-nanocad': ['Платформа NanoCAD', 'Платформа nanoCAD'],
  'scad-office': ['Онлайн курс «SCAD office»', 'Онлайн курс «SCAD Office»'],
}

/** То же написание в описании карточки, результате и программе курса. */
const WORDS: [from: string, to: string][] = [
  ['NanoCAD', 'nanoCAD'],
  ['SCAD office', 'SCAD Office'],
  ['3Ds MAX', '3ds Max'],
  ['3Ds max', '3ds Max'],
]

/**
 * Темы программы, которые стояли над заголовком программы или обычной строкой и попадали в «Подробнее о
 * курсе»: возвращаем в программу. Слова те же. Нет хоть одного куска — курс пропускаем.
 */
const INTRO_BIM = '## Программа курса\n\n- Введение в специальность: кто такой'
const INTRO_BIM_NEW = '## Программа курса\n\n### Введение в специальность\n\n- Кто такой'
const PROGRAMS: Record<string, [from: string, to: string][]> = {
  'bim-koordinator': [[INTRO_BIM, INTRO_BIM_NEW]],
  'polnyy-bim-menedzher': [[INTRO_BIM, INTRO_BIM_NEW]],
  'raschet-pk-lira-fem-soglasno-evronormam-sp-rk-en-prodvinutyh': [
    ['\n\nТема 1. ', '\n\n### 1. '],
    ['\n\nТема 2. ', '\n\n### 2. '],
    ['\n\nТема 4. ', '\n\n### 4. '],
  ],
  'ochnyy-raschet-normam-sp-rk-en-pk-lira-fem-prodvinutyy': [
    ['\n\n## Программа курса', ''],
    [
      '\n\n1. Расчет монолитного каркасного здания',
      '\n\n## Программа курса\n\n### 1. Расчет монолитного каркасного здания',
    ],
    ['использование системы ГРУНТ):\n', 'использование системы ГРУНТ)\n'],
    ['### 3. Расчет пространственного здания:', '### 3. Расчет пространственного здания'],
    [
      '### 9. Расчет пространственного металлического каркаса:',
      '### 9. Расчет пространственного металлического каркаса',
    ],
    [
      '### 14. Расчет пространственного здания с учетом сейсмического воздействия:',
      '### 14. Расчет пространственного здания с учетом сейсмического воздействия',
    ],
  ],
  'autodesk-civil-3d-zheleznye-dorogi-uglublennyy': [
    ['\n\n## Программа курса', ''],
    ['\n\nВведение\n\n', '\n\n## Программа курса\n\n### Введение\n\n'],
    ['\n\nПодготовка программы к работе\n\n', '\n\n### Подготовка программы к работе\n\n'],
    ['\n\nУправление проектами в Civil 3D\n\n', '\n\n### Управление проектами в Civil 3D\n\n'],
  ],
  'ot-razrabotchika-zapisi-platforma-nanocad-osnovy-3d': [
    [
      '## Программа курса\n\n- Знакомимся с интерфейсом',
      '## Программа курса\n\n### 1. Интерфейс и основные принципы\n\nЗнакомимся с интерфейсом',
    ],
  ],
}

export async function up({ db }: MigrateUpArgs): Promise<void> {
  for (const [slug, [from, to]] of Object.entries(TITLES))
    await db.execute(
      sql`update courses_locales l set title = ${to}
          from courses c where c.id = l._parent_id and c.slug = ${slug} and l._locale = 'ru'
          and l.title = ${from}`,
    )
  for (const [from, to] of WORDS)
    await db.execute(
      sql`update courses_locales set summary = replace(summary, ${from}, ${to}),
          outcome = replace(outcome, ${from}, ${to}), description = replace(description, ${from}, ${to})
          where _locale = 'ru' and (strpos(coalesce(summary, ''), ${from}) > 0
          or strpos(coalesce(outcome, ''), ${from}) > 0 or strpos(coalesce(description, ''), ${from}) > 0)`,
    )
  for (const [slug, edits] of Object.entries(PROGRAMS)) {
    const { rows } = await db.execute(
      sql`select l.id, l.description from courses_locales l join courses c on c.id = l._parent_id
          where c.slug = ${slug} and l._locale = 'ru'`,
    )
    const row = rows[0]
    if (!row) continue
    let text = String(row.description ?? '')
    if (!edits.every(([from]) => text.includes(from))) continue
    for (const [from, to] of edits) text = text.replace(from, to)
    await db.execute(sql`update courses_locales set description = ${text} where id = ${row.id}`)
  }
}

/** Прежние написания не возвращаем. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
