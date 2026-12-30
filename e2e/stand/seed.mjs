// Данные стенда: выдуманные курсы, даты, тренеры, отзывы и люди. Запускает e2e/stand/run.mjs.
// Адреса первых курсов известны тестам (e2e/tests/stand.ts) — их не менять.

import config from '@payload-config'
import { getPayload } from 'payload'
import { lessonDays } from '../../src/domain/lessonDays.mjs'
import { ADMIN } from './settings.mjs'

/** День от сегодня, полдень UTC — так дату хранит сайт. */
const day = (shift) => {
  const date = new Date(Date.now() + shift * 86_400_000)
  return `${date.toISOString().slice(0, 10)}T12:00:00.000Z`
}

const PROGRAM = [
  'Выдуманный курс для автопроверки сайта. Учим работать в программе на одном сквозном примере.',
  '',
  '## Программа курса',
  '',
  ...[1, 2, 3, 4].flatMap((n) => [
    `### День ${n}`,
    '',
    `Тема дня ${n}`,
    '',
    '- Первый шаг примера',
    '- Второй шаг примера',
    '- Разбор ошибок',
    '',
  ]),
  '## Документ',
  '',
  'Сертификат учебного центра.',
].join('\n')

/** Как у части курсов старого сайта: разделы обычной строкой, заголовок программы дважды. */
const LOOSE = `Цель: дать представление о том, как устроен учебный пример.
Требования к слушателям: уверенная работа с компьютером.
## Программа курса
### ПРОГРАММА КУРСА
Введение
- BIM технологии в проектировании - Информационная модель здания.
- Обзор основных возможностей программы.
- Пользовательский интерфейс программы.
- Свойства элементов и Диспетчера проекта.
- Основные настройки проекта.
- Горячие клавиши.
- Уровни детализации и визуальные стили проекта.
Основы моделирования зданий
- Уровни и сетки осей. Способы создания и редактирования.
- Стены. Способы создания, построения и редактирования.
- Навесные стены – витрины, витражи. Создание и редактирование. Схемы разрезки стены, импосты, добавление и удаление, работа с панелями витрины.
- Двери. Окна. Размещение, настройка отображения. Использование библиотечных элементов.
- Перекрытия. Способы создания и редактирования.
- Колонны архитектурные и несущие. Расположение на сетке осей.
Семейства
- Загрузка и добавление семейств.
- Создание простых семейств.
Оформление рабочей документации
- Формирование проектной документации.
- Создание листов и ведомостей.
ВИЗУАЛИЗАЦИЯ ПРОЕКТА
- Рендер. Настройки и возможности базового инструмента.
- Материалы и освещение.
Печать
- Экспорт в PDF.
Проверка модели
- Поиск ошибок.`

const TOPICS = ['Архитектура', 'Конструкции', 'Инженерные сети', 'Дороги', 'Сметы', '1С']
const SOFTWARE = ['AutoCAD', 'Revit', 'Civil 3D', 'LIRA-FEM', 'АВС-KZ', '1С']

/** Курсы, с которыми работают тесты. */
const MAIN = [
  {
    slug: 'stend-autocad',
    title: 'AutoCAD. Курс стенда',
    price: 100_000,
    payNow: true,
    launch: 30,
    about:
      'Проходите учебный пример целиком: от пустого листа до печати.\n\nЧто нужно заранее: уверенно пользоваться компьютером.\nДадим для работы: шаблоны стенда.',
  },
  // workdays: занятия каждый будний день — дни недели выходят из таблицы точно.
  {
    slug: 'stend-revit',
    title: 'Revit. Курс стенда',
    price: 150_000,
    payNow: true,
    launch: 25,
    workdays: true,
  },
  { slug: 'stend-reserve', title: 'Civil 3D. Резерв стенда', price: 180_000, launch: 150 },
  // program: у Civil 3D есть группы — на странице курса «Ближайшая группа по этой программе».
  {
    slug: 'stend-no-date',
    title: 'Civil 3D. Без даты',
    price: 90_000,
    launch: null,
    program: 2,
    description: LOOSE,
    skills: [
      'Моделировать стены, витражи, потолки и колонны',
      'Создавать отделку и развёртки помещений',
      'Работать с семействами электроприборов',
      'Настраивать цветовое зонирование',
      'Оформлять документацию и делать рендер',
    ],
  },
]
const MORE = Array.from({ length: Number(process.env.E2E_COURSES) || 32 }, (_, i) => ({
  slug: `stend-kurs-${i + 1}`,
  title: `${SOFTWARE[i % 6]}. Учебный курс стенда № ${i + 1}`,
  price: 80_000 + i * 5000,
  payNow: i % 2 === 0,
  launch: i % 3 === 2 ? null : 5 + (i % 27) * 3,
}))

/** Предпоследним: первые шесть курсов ведут тренеры (ниже), последний правит тест админки. */
const RECORDED = [
  // Запись: ни группы, ни дат, ни занятий вживую.
  {
    slug: 'stend-zapisi',
    title: 'Онлайн курс в записи «Отопление на стенде»',
    price: null,
    launch: null,
    program: 1,
  },
  // Экзамен лежит в «Курсах», но в каталоге его нет — ссылка с «Сертификации».
  {
    slug: 'stend-ekzamen',
    title: 'Сертификация Autodesk Certified Professional (стенд)',
    price: null,
    launch: null,
    program: 1,
  },
]

const payload = await getPayload({ config })
const create = (collection, data) => payload.create({ collection, data, overrideAccess: true })

try {
  await create('users', { ...ADMIN, role: 'admin', canMarkPaid: true })
  const topics = []
  for (const title of TOPICS) topics.push(await create('course-topics', { title }))
  const programs = []
  for (const title of SOFTWARE) programs.push(await create('software', { title }))
  const trainers = []
  // Больше шести: иначе на странице «Тренеры» нет поиска и кнопок программ.
  for (const title of [
    'Примеров Пётр',
    'Образцова Анна',
    'Стендов Игорь',
    'Пробный Олег',
    'Тестова Ирина',
    'Проверкин Лев',
    'Учебная Вера',
  ])
    trainers.push(
      await create('trainers', {
        title,
        status: 'published',
        position: 'Тренер стенда',
        experience: '10 лет в проектировании',
        qualification: 'Выдуманный тренер для автопроверки.',
      }),
    )

  await create('trainers', { title: 'Бывшев Семён', slug: 'byvshev-semen', status: 'draft' })

  for (const [i, item] of [
    ...MAIN,
    ...MORE.slice(0, -1),
    ...RECORDED,
    ...MORE.slice(-1),
  ].entries()) {
    const course = await create('courses', {
      title: item.title,
      slug: item.slug,
      status: 'published',
      featured: i < 8,
      payNow: item.payNow ?? false,
      level: i % 2 ? 'working' : 'start',
      summary:
        'Короткое описание выдуманного курса: что делаем на занятиях и что получится в конце.',
      description: item.description ?? PROGRAM,
      about: item.about ?? null,
      outcome: 'Соберёте учебный пример от начала до печати.',
      audience: [
        { title: 'Новичок', text: 'Начнёте с нуля и дойдёте до готового примера.' },
        { title: 'Практик', text: 'Наведёте порядок в том, что уже умеете.' },
      ],
      skills: (item.skills ?? ['Создавать пример', 'Проверять пример', 'Печатать']).map((text) => ({
        text,
      })),
      formats: i % 2 ? ['online'] : ['online', 'offline'],
      duration: '40 ак. часов',
      price: item.price,
      topics: [topics[i % topics.length].id],
      software: [programs[item.program ?? i % programs.length].id],
    })
    if (item.launch === null) continue
    await create('launches', {
      status: 'open',
      source: 'admin',
      code: `СТ-${i + 1}`,
      course: course.id,
      start: day(item.launch),
      end: day(item.launch + 10),
      days: item.workdays
        ? lessonDays({
            start: day(item.launch).slice(0, 10),
            end: day(item.launch + 10).slice(0, 10),
          }).days.length
        : 6,
      time: '18:30–21:00',
      format: i % 2 ? 'online' : 'offline',
      trainer: trainers[i % trainers.length].id,
      price: item.price,
      seatsMin: 4,
      seatsMax: 12,
      seatsFree: 10,
    })
    if (i < 6)
      await create('reviews', {
        name: `Слушатель ${i + 1}`,
        status: 'published',
        position: 'Инженер',
        company: 'Выдуманная компания',
        course: course.id,
        text: 'Выдуманный отзыв для автопроверки: занятия понятные, тренер отвечал на вопросы.',
        received: 2026,
      })
  }
  // Для проверок пачки «Найти и выбрать» (e2e/tests/find.spec.ts): группа заполнена, группу отменили, у
  // курса есть и онлайн-, и очная группа. Программы своей нет — в подсказки соседних курсов не попадают.
  for (const item of [
    { slug: 'stend-full', title: 'Геология. Мест нет на стенде', free: 0, status: 'open' },
    // Свободные места менеджер не вписал (e2e/tests/small.spec.ts).
    {
      slug: 'stend-no-seats',
      title: 'Замеры на стенде',
      free: null,
      status: 'open',
      leader: 'Ольга Стендова',
    },
    { slug: 'stend-cancelled', title: 'Геодезия. Отмена на стенде', free: 10, status: 'cancelled' },
    {
      slug: 'stend-offline',
      title: 'Сканирование на стенде',
      free: 10,
      status: 'open',
      both: true,
    },
  ]) {
    const course = await create('courses', {
      title: item.title,
      slug: item.slug,
      status: 'published',
      payNow: true,
      level: 'start',
      outcome: 'Разберёте учебный пример стенда.',
      difference: 'учебный пример со своей строкой отличия.',
      leader: item.leader ?? null,
      duration: '20 ак. часов',
      price: 100_000,
      topics: [topics[0].id],
    })
    for (const format of item.both ? ['online', 'offline'] : ['online'])
      await create('launches', {
        status: item.status,
        source: 'admin',
        code: `НВ-${item.slug}-${format}`,
        // Имени из таблицы нет среди тренеров — на сайт оно не выходит (e2e/tests/center.spec.ts).
        teacherName: 'Неизвестнов Фёдор',
        course: course.id,
        start: day(format === 'online' ? 40 : 60),
        end: day(format === 'online' ? 50 : 70),
        days: 6,
        time: '10:00–13:00',
        format,
        price: 100_000,
        seatsMax: 12,
        seatsFree: item.free,
      })
  }
  // Тренеры ведут курсы разных программ: на «Тренерах» есть из чего выбирать.
  const { docs: some } = await payload.find({
    collection: 'courses',
    limit: 6,
    sort: 'id',
    depth: 0,
  })
  for (const [i, trainer] of trainers.entries())
    await payload.update({
      collection: 'trainers',
      id: trainer.id,
      data: { courses: [some[i % 6].id] },
      overrideAccess: true,
    })
  for (const [slug, title] of [
    ['about', 'О центре'],
    ['oferta', 'Договор-оферта'],
    ['requisites', 'Реквизиты'],
    ['payment', 'Правила оплаты'],
    ['refund', 'Правила возврата и переноса'],
    ['privacy-policy', 'Политика конфиденциальности'],
    ['consent', 'Согласие на обработку данных'],
  ])
    await create('pages', {
      slug,
      title,
      status: 'published',
      body: 'Выдуманный текст страницы.\n\n## Раздел\n\n- Первый пункт\n- Второй пункт',
    })
  for (let i = 1; i <= 4; i++)
    await create('publications', {
      title: `Новость стенда № ${i}`,
      kind: i % 2 ? 'news' : 'article',
      status: 'published',
      publishedAt: day(-i * 5),
      // Длинный анонс и обложка — у свежей: проверяем полосу (e2e/tests/trust.spec.ts).
      excerpt: 'Выдуманная новость для автопроверки. '.repeat(i === 1 ? 8 : 1).trim(),
      coverUrl: i === 1 ? '/images/covers/1.webp' : null,
      body: 'Первый абзац новости.\n\n## Раздел\n\nВторой абзац новости.',
    })
  await payload.updateGlobal({
    slug: 'site-settings',
    data: {
      phones: [
        { label: '8 (7172) 00-00-00', tel: '+77172000000' },
        { label: '8 (701) 000-00-00', tel: '+77010000000' },
      ],
      whatsapp: '+77010000000',
      address: 'г. Астана, ул. Выдуманная, 1',
      hours: 'Пн–Пт, 9:00–18:00',
    },
    overrideAccess: true,
  })
  // Кабинет включён только здесь, в базе стенда, которая стирается при следующем запуске.
  await payload.updateGlobal({
    slug: 'cabinet-settings',
    data: { enabled: true },
    overrideAccess: true,
  })
  console.log(`Стенд заполнен: ${MAIN.length + MORE.length + RECORDED.length} курсов.`)
} catch (error) {
  console.error(error)
  process.exitCode = 1
} finally {
  await payload.destroy()
  process.exit(process.exitCode ?? 0)
}
