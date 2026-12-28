import {
  APIError,
  type CollectionAfterChangeHook,
  type CollectionBeforeChangeHook,
  type CollectionBeforeDeleteHook,
  type CollectionConfig,
  type Field,
} from 'payload'
import { astanaToday } from '../../domain/courseSchedule.mjs'
import { addChange, launchState } from '../../domain/launchChanges.mjs'
import { dateToDay, dayToDate, SHEET_FIELDS, saleState } from '../../domain/launchSync.mjs'
import { moveLessons } from '../../lib/cabinet/enroll'
import { checkOpenings } from '../../lib/courseOpening'
import { isAdmin, isEditor, isStaff } from '../access'
import { textField } from '../fields'
import { FORMAT_OPTIONS } from './courses'

/** Отличаются ли значения поля (связь — по id). */
function differs(a: unknown, b: unknown) {
  const id = (value: unknown) =>
    value && typeof value === 'object' && 'id' in value ? (value as { id: unknown }).id : value
  const norm = (value: unknown) => {
    const plain = id(value)
    return plain === undefined || plain === '' ? null : plain
  }
  return String(norm(a)) !== String(norm(b))
}

const DAY_FIELDS = ['start', 'end'] as const

/** У запуска есть группа в личном кабинете (ученики, записи) — сначала удаляют её. */
const beforeDelete: CollectionBeforeDeleteHook = async ({ id, req }) => {
  const { totalDocs } = await req.payload.count({
    collection: 'study-groups',
    where: { launch: { equals: id } },
    overrideAccess: true,
    req,
  })
  if (totalDocs)
    throw new APIError(
      'По этому запуску есть группа в личном кабинете. Чтобы убрать курс с сайта, поставьте статус «Отменён».',
      409,
      null,
      true,
    )
}

/**
 * Перед сохранением: даты — полдень UTC (день по Астане не съезжает), подпись для списков.
 * Правка в админке поля из таблицы у запуска из таблицы — «изменено вручную» (решение «гибрид»).
 * Снятая галочка «изменено вручную» — вернуть всё как в последней прочитанной строке таблицы.
 * Синхронизация пишет с req.context.fromSheet — её правки ручными не считаются.
 */
const beforeChange: CollectionBeforeChangeHook = ({ data, originalDoc, operation, req }) => {
  for (const name of DAY_FIELDS) {
    const value = data[name] as string | null | undefined
    if (value) data[name] = dayToDate(dateToDay(value))
  }
  const fromSheet = Boolean(req.context?.fromSheet)
  const source = data.source ?? originalDoc?.source
  if (operation === 'update' && !fromSheet && source === 'sheet' && originalDoc) {
    const restore = originalDoc.manualEdit === true && data.manualEdit === false
    const row = originalDoc.sheetRow as Record<string, unknown> | null | undefined
    if (restore && row) {
      for (const name of SHEET_FIELDS) if (name in row) data[name] = row[name]
      data.manualEdit = false
    } else if (!restore) {
      const changed = SHEET_FIELDS.some(
        (name) => name in data && differs(data[name], originalDoc[name]),
      )
      if (changed) data.manualEdit = true
    }
  }
  // Дату, время, формат поменяли или группу отменили (в админке или таблицей): помним, какой она была, —
  // по этому видно, кого ещё не предупредили. Из браузера поле не берём: страница могла устареть.
  data.changes =
    operation === 'update' && originalDoc
      ? addChange(
          originalDoc.changes,
          launchState(originalDoc),
          launchState({ ...originalDoc, ...data }),
          new Date().toISOString(),
        )
      : null
  const code = data.code ?? originalDoc?.code
  const start = dateToDay((data.start ?? originalDoc?.start) as string | null)
  const title = data.titleInSheet ?? originalDoc?.titleInSheet
  data.label = [code, start.split('-').reverse().join('.'), title].filter(Boolean).join(' · ')
  return data
}

/**
 * После правки запуска в админке: если на него теперь можно записаться (например, Антон поставил
 * «Открыть продажу раньше»), сразу проверяем подписки резерва этого курса — письмо и дело менеджеру
 * уходят без ожидания ночной проверки. Синхронизация таблицы проверяет подписки сама после чтения.
 * Сбой проверки не мешает сохранить запуск: подписки проверятся ночью.
 */
const afterChange: CollectionAfterChangeHook = async ({ doc, previousDoc, operation, req }) => {
  // Даты перенесли — уроки группы в личном кабинете переезжают вместе со ссылками.
  if (operation === 'update' && previousDoc) await moveLessons(req, previousDoc, doc)
  if (req.context?.fromSheet) return doc
  const courseId = doc.course && typeof doc.course === 'object' ? doc.course.id : doc.course
  if (typeof courseId !== 'number') return doc
  const today = astanaToday()
  if (saleState(doc, today) !== 'sale' || saleState(previousDoc ?? {}, today) === 'sale') return doc
  try {
    await checkOpenings(req.payload, courseId, req)
  } catch (error) {
    console.error('Подписки на открытие записи после правки запуска:', error)
  }
  return doc
}

const sidebar = (field: Field): Field =>
  ({
    ...field,
    admin: { ...field.admin, position: 'sidebar' },
  }) as Field

/**
 * Запуск курса — одна группа с датами (строка таблицы «Расписание курсов»). Решение «гибрид»
 * (DECISIONS.md, 03.12.2026): таблица — главная, админка — для исключений.
 */
export const launches: CollectionConfig = {
  slug: 'launches',
  labels: { singular: 'Запуск курса', plural: 'Запуски курсов' },
  // Гостям запуски через API не отдаём (здесь ссылка на занятие): страницы сайта читают их сами.
  access: { read: isStaff, create: isEditor, update: isEditor, delete: isAdmin },
  admin: {
    useAsTitle: 'label',
    defaultColumns: ['label', 'course', 'start', 'status', 'manualEdit', 'missing'],
    listSearchableFields: ['code', 'titleInSheet', 'teacherName'],
    description:
      'Запуски приходят из Google-таблицы «Расписание курсов» (раз в сутки и кнопкой «Прочитать ' +
      'сейчас» на странице «Расписание курсов»). Поправленный здесь запуск таблица больше не ' +
      'перезаписывает. Свой запуск без таблицы (корпоративная группа) можно завести кнопкой «Создать».',
  },
  defaultSort: 'start',
  hooks: {
    beforeChange: [beforeChange],
    afterChange: [afterChange],
    beforeDelete: [beforeDelete],
  },
  fields: [
    { name: 'label', type: 'text', admin: { hidden: true } },
    {
      // Группа личного кабинета по этому запуску: открыть или создать.
      name: 'groupLink',
      type: 'ui',
      admin: { components: { Field: '/components/LaunchGroup/LaunchGroup#LaunchGroup' } },
    },
    {
      // Кого касается перенос или отмена и готовое письмо им (аудит 28.12.2026, № 40).
      name: 'lettersPanel',
      type: 'ui',
      admin: { components: { Field: '/components/LaunchLetters/LaunchLetters#LaunchLetters' } },
    },
    {
      // Запуск на сайте виден всегда, кроме отменённых и пропавших из таблицы (src/lib/launches.ts).
      name: 'status',
      label: 'Статус',
      type: 'select',
      required: true,
      defaultValue: 'open',
      options: [
        { label: 'Набор открыт', value: 'open' },
        { label: 'Запущен (идёт, набор закрыт)', value: 'started' },
        { label: 'Отменён', value: 'cancelled' },
      ],
      admin: { position: 'sidebar' },
    },
    sidebar({
      name: 'earlySale',
      label: 'Открыть продажу раньше',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        description:
          'Старт дальше чем через 3 месяца — на сайте «Записаться в резерв». Галочка — сразу «Записаться».',
      },
    }),
    sidebar({
      name: 'manualEdit',
      label: 'Изменено вручную',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        description:
          'Ставится сама, если поправить запуск из таблицы. Таблица его больше не меняет. ' +
          'Снимите галочку и сохраните — запуск вернётся как в таблице.',
      },
    }),
    sidebar({
      name: 'missing',
      label: 'Нет в таблице',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        readOnly: true,
        description: 'Строка пропала из таблицы: запуск скрыт с сайта, но не удалён.',
      },
    }),
    sidebar({
      name: 'source',
      label: 'Откуда',
      type: 'select',
      defaultValue: 'admin',
      options: [
        { label: 'Из таблицы', value: 'sheet' },
        { label: 'Заведён в админке', value: 'admin' },
      ],
      admin: { readOnly: true },
    }),
    {
      type: 'row',
      fields: [
        {
          ...textField('code', 'Код запуска'),
          unique: true,
          index: true,
          admin: { description: 'Как в таблице, например 2611-ACADa.' },
        } as Field,
        {
          name: 'course',
          label: 'Курс',
          type: 'relationship',
          relationTo: 'courses',
          index: true,
        },
      ],
    },
    {
      ...textField('titleInSheet', 'Название в таблице'),
      admin: {
        description: 'Как курс назван в таблице. Если курс не нашёлся — выберите его выше.',
      },
    } as Field,
    {
      type: 'row',
      fields: [
        {
          name: 'start',
          label: 'Дата начала',
          type: 'date',
          required: true,
          index: true,
          admin: { date: { pickerAppearance: 'dayOnly', displayFormat: 'dd.MM.yyyy' } },
        },
        {
          name: 'end',
          label: 'Дата окончания',
          type: 'date',
          admin: { date: { pickerAppearance: 'dayOnly', displayFormat: 'dd.MM.yyyy' } },
        },
        { name: 'days', label: 'Дней занятий', type: 'number', min: 1 },
        textField('time', 'Время (например, 19:00–20:30)'),
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'format',
          label: 'Формат',
          type: 'select',
          options: FORMAT_OPTIONS,
          defaultValue: 'online',
        },
        textField('place', 'Место / формат как в таблице'),
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'trainer',
          label: 'Тренер',
          type: 'relationship',
          relationTo: 'trainers',
        },
        textField('teacherName', 'Преподаватель в таблице'),
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'price', label: 'Цена за слушателя, ₸', type: 'number', min: 0 },
        { name: 'seatsMin', label: 'Мин. мест', type: 'number', min: 0 },
        { name: 'seatsMax', label: 'Макс. мест', type: 'number', min: 0 },
      ],
    },
    {
      // Не из таблицы: таблица эти поля не трогает, правка не делает запуск «изменённым вручную».
      type: 'collapsible',
      label: 'Продажи на сайте: ранняя цена, места, ссылка на занятие',
      admin: {
        description:
          'Честная срочность (GROWTH 8): показываем только то, что вписано здесь. Свободные места сайт уменьшает сам: после оплаты картой и после отметки «Оплата получена» в заказе. Вручную за такие заказы их не уменьшайте.',
      },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'earlyPrice',
              label: 'Ранняя цена за слушателя, ₸',
              type: 'number',
              min: 0,
              admin: { description: 'Меньше обычной цены. Пусто — без ранней цены.' },
            },
            {
              name: 'earlyUntil',
              label: 'Ранняя цена действует по',
              type: 'date',
              admin: {
                date: { pickerAppearance: 'dayOnly', displayFormat: 'dd.MM.yyyy' },
                description: 'Включительно. После этой даты — обычная цена.',
              },
            },
            {
              name: 'seatsFree',
              label: 'Свободных мест',
              type: 'number',
              min: 0,
              admin: {
                description:
                  'Пусто — не показываем. Мало мест — «Осталось N мест», 0 — «Мест нет» (запись на эту группу закрыта).',
              },
            },
          ],
        },
        {
          ...textField('lessonLink', 'Ссылка на занятие (Zoom)'),
          admin: {
            description:
              'Стоит в личном кабинете у каждого урока и в письмах накануне и в день старта — тем, кто оплатил. Очно — пусто: в письме будет адрес центра.',
          },
        } as Field,
      ],
    },
    {
      ...textField('programLink', 'Ссылка «Программа курса» из таблицы'),
      admin: { readOnly: true },
    } as Field,
    // Последняя прочитанная строка таблицы: из неё «Вернуть как в таблице».
    { name: 'sheetRow', type: 'json', admin: { hidden: true } },
    // Какой группа была до каждой перемены (src/domain/launchChanges.mjs).
    { name: 'changes', type: 'json', admin: { hidden: true } },
  ],
}
