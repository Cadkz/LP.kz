import { randomUUID } from 'node:crypto'
import {
  APIError,
  type CollectionAfterChangeHook,
  type CollectionBeforeChangeHook,
  type CollectionConfig,
  type Field,
  type PayloadRequest,
  type Validate,
} from 'payload'
import type { Launch, StudyGroup } from '../../../payload-types'
import { isEmail, normalizeEmail, safeLink } from '../../domain/cabinet.mjs'
import { dateToDay, dayToDate } from '../../domain/launchSync.mjs'
import { lessonDays } from '../../domain/lessonDays.mjs'
import { enrollLaunch } from '../../lib/cabinet/enroll'
import { isAdmin, isEditor } from '../access'
import { textField } from '../fields'

const nobody = () => false
const relId = (value: unknown) =>
  value && typeof value === 'object' && 'id' in value ? (value as { id: number }).id : value
const DAY = {
  date: { pickerAppearance: 'dayOnly', displayFormat: 'dd.MM.yyyy' },
} as const

const linkCheck: Validate = (value: unknown) =>
  !value || safeLink(value) ? true : 'Нужна ссылка целиком, начиная с https://'

/** Ссылка одного урока. */
const link = (name: string, label: string, description: string): Field =>
  ({
    ...textField(name, label),
    validate: linkCheck,
    admin: { description, placeholder: 'https://', width: '50%' },
  }) as Field

async function loadLaunch(req: PayloadRequest, id: unknown): Promise<Launch | null> {
  if (typeof id !== 'number') return null
  return req.payload.findByID({
    collection: 'launches',
    id,
    depth: 0,
    disableErrors: true,
    overrideAccess: true,
    req,
  })
}

/**
 * Новая группа: уроки заводятся по дням запуска (src/domain/lessonDays.mjs), название — как у
 * запуска. Выбрали другой запуск, а уроков ещё нет, — тоже. Дни уроков — полдень UTC, как у запусков.
 */
const groupBeforeChange: CollectionBeforeChangeHook<StudyGroup> = async ({
  data,
  originalDoc,
  operation,
  req,
}) => {
  const launchId = relId(data.launch ?? originalDoc?.launch)
  const moved = operation === 'create' || launchId !== relId(originalDoc?.launch)
  if (moved) {
    const launch = await loadLaunch(req, launchId)
    if (launch) data.label = launch.label
    if (launch && !(data.lessons ?? originalDoc?.lessons)?.length) {
      const found = lessonDays({
        start: dateToDay(launch.start),
        end: dateToDay(launch.end),
        days: launch.days,
      })
      data.lessons = found.days.map((day) => ({ date: dayToDate(day) }))
      data.checkDates = !found.sure
    }
  }
  for (const lesson of data.lessons ?? [])
    if (lesson.date) lesson.date = dayToDate(dateToDay(lesson.date))
  return data
}

/** В новую группу сразу попадают те, кто её уже оплатил. Группу заводит сайт сам — учеников добавит он же. */
const groupAfterChange: CollectionAfterChangeHook<StudyGroup> = async ({ doc, operation, req }) => {
  if (operation === 'create' && !req.context?.enrolling) await enrollLaunch(req, doc)
  return doc
}

/**
 * Группа курса в личном кабинете (этап 8): запуск из расписания, уроки и ученики. Даты, время,
 * формат и тренер — из запуска, здесь только ссылки Zoom и записи.
 */
export const studyGroups: CollectionConfig = {
  slug: 'study-groups',
  labels: { singular: 'Группа в кабинете', plural: 'Группы и записи' },
  access: { read: isEditor, create: isEditor, update: isEditor, delete: isAdmin },
  admin: {
    useAsTitle: 'label',
    defaultColumns: ['label', 'launch', 'updatedAt'],
    description:
      'Группы личного кабинета: ученики, ссылки Zoom и записи уроков. Группа появляется сама, когда пришла первая оплата, или кнопкой «Создать группу в личном кабинете» в «Датах групп». Заводите здесь — выберите группу из расписания и сохраните: уроки появятся по её дням.',
  },
  defaultSort: '-createdAt',
  hooks: {
    beforeChange: [groupBeforeChange],
    afterChange: [groupAfterChange],
    // Группу удаляют вместе с записями её учеников: сами по себе они ничего не значат.
    beforeDelete: [
      async ({ id, req }) => {
        await req.payload.delete({
          collection: 'group-members',
          where: { group: { equals: id } },
          overrideAccess: true,
          req,
        })
      },
    ],
  },
  fields: [
    { name: 'label', label: 'Группа', type: 'text', admin: { hidden: true } },
    {
      name: 'launch',
      label: 'Группа из расписания',
      type: 'relationship',
      relationTo: 'launches',
      required: true,
      unique: true,
      index: true,
      admin: {
        description:
          'Даты, время, формат, тренер и общая ссылка на занятие — в «Датах групп». Поменяли их там — в кабинете они поменяются сами.',
      },
    },
    {
      name: 'studentsPanel',
      type: 'ui',
      admin: { components: { Field: '/components/GroupMembers/GroupMembers#GroupMembers' } },
    },
    {
      name: 'lessons',
      label: 'Уроки',
      type: 'array',
      labels: { singular: 'Урок', plural: 'Уроки' },
      admin: {
        description:
          'До занятия ученик видит ссылку Zoom, после занятия на том же месте — запись. Запись открыта тем, кто оплатил курс полностью.',
        initCollapsed: false,
        components: { RowLabel: '/components/LessonRowLabel/LessonRowLabel#LessonRowLabel' },
      },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'date', label: 'День', type: 'date', admin: { ...DAY, width: '30%' } },
            {
              ...textField('title', 'Тема урока (необязательно)'),
              admin: { width: '70%' },
            } as Field,
          ],
        },
        {
          type: 'row',
          fields: [
            link('zoom', 'Ссылка Zoom', 'Пусто — общая ссылка на занятие из «Дат групп».'),
            link('recording', 'Запись урока', 'Ссылка на видео YouTube (доступ «по ссылке»).'),
          ],
        },
      ],
    },
    {
      name: 'checkDates',
      label: 'Дни уроков нужно проверить',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        position: 'sidebar',
        description:
          'Сайт ставит галочку, если не уверен в днях: число занятий в расписании не сошлось с датами или даты перенесли. Пока она стоит, ученик видит «Дни уточняются» вместо дней уроков. Проверили — снимите.',
      },
    },
  ],
}

/** Поля, которые пишет только сайт: из админки и через API их не поменять. */
const SITE_FIELDS = ['source', 'order', 'seatKey'] as const

const memberBeforeChange: CollectionBeforeChangeHook = ({ data, originalDoc, operation, req }) => {
  if ('email' in data) data.email = normalizeEmail(data.email) || null
  if (data.accessUntil) data.accessUntil = dayToDate(dateToDay(data.accessUntil))
  if (!req.context?.enrolling) {
    // Перенести только в кабинете — напоминания и место остались бы в прежней группе (№ 41).
    if (
      operation === 'update' &&
      originalDoc?.source === 'order' &&
      'group' in data &&
      relId(data.group) !== relId(originalDoc.group)
    )
      throw new APIError(
        'Этот ученик пришёл из заказа. Чтобы перевести его, откройте заказ и нажмите «Перевести в другую группу»: вместе с ним перейдут место, напоминания и письма.',
        409,
        null,
        true,
      )
    if (operation === 'create')
      Object.assign(data, { source: 'manual', order: null, seatKey: null })
    else for (const name of SITE_FIELDS) data[name] = relId(originalDoc?.[name]) ?? null
  }
  return data
}

/**
 * Ученик группы. Из оплаченного заказа попадает сам (src/lib/cabinet/enroll.ts), остальных
 * добавляет сотрудник. Открыт ли доступ, здесь не хранится: считается по заказу в момент входа.
 */
export const groupMembers: CollectionConfig = {
  slug: 'group-members',
  labels: { singular: 'Ученик', plural: 'Ученики групп' },
  access: {
    read: isEditor,
    create: isEditor,
    update: isEditor,
    // Ученика из заказа не удаляют: сайт добавит его снова. Доступ закрывают галочкой.
    delete: ({ req }) =>
      req.user?.role === 'admin' ||
      (req.user?.role === 'editor' ? { source: { equals: 'manual' } } : false),
  },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'email', 'group', 'source', 'accessUntil', 'blocked'],
    listSearchableFields: ['name', 'email', 'phone'],
    description:
      'Все ученики личного кабинета. Удобнее работать с ними внутри группы: «Личный кабинет» → «Группы и записи».',
  },
  defaultSort: '-createdAt',
  hooks: { beforeChange: [memberBeforeChange] },
  fields: [
    {
      name: 'group',
      label: 'Группа',
      type: 'relationship',
      relationTo: 'study-groups',
      required: true,
      index: true,
      admin: {
        description:
          'Добавили сами — другую группу выберите здесь. Ученика из заказа переводят в заказе: «Перевести в другую группу».',
      },
    },
    textField('name', 'ФИО', true),
    {
      type: 'row',
      fields: [
        {
          name: 'email',
          label: 'Почта',
          type: 'text',
          index: true,
          validate: (value: unknown) =>
            !value || isEmail(normalizeEmail(value))
              ? true
              : 'Проверьте почту: одна, вида name@mail.kz',
          admin: {
            description: 'По этой почте ученик входит в кабинет. Без неё войти нельзя.',
          },
        },
        textField('phone', 'Телефон'),
      ],
    },
    {
      name: 'accessUntil',
      label: 'Доступ к урокам до',
      type: 'date',
      admin: {
        ...DAY,
        description:
          'Включительно. Пусто — год со дня окончания курса. Потом остаётся только сертификат.',
      },
    },
    {
      name: 'certificate',
      label: 'Сертификат (PDF)',
      type: 'upload',
      relationTo: 'certificates',
      admin: {
        description:
          'Файл PDF до 4 МБ. Ученик скачает его в кабинете, в том числе когда доступ к урокам закончится.',
      },
    },
    {
      type: 'row',
      fields: [
        {
          ...textField('certificateName', 'ФИО для сертификата'),
          admin: {
            width: '60%',
            description:
              'Из анкеты слушателя в кабинете. Пусто — анкету ещё не заполнил, берите ФИО.',
          },
        } as Field,
        {
          name: 'nameConfirmedAt',
          label: 'Когда заполнил анкету',
          type: 'date',
          admin: { width: '40%', readOnly: true },
        },
      ],
    },
    {
      name: 'blocked',
      label: 'Закрыть доступ к этому курсу',
      type: 'checkbox',
      defaultValue: false,
    },
    {
      name: 'source',
      label: 'Откуда',
      type: 'select',
      required: true,
      defaultValue: 'manual',
      options: [
        { label: 'Из заказа', value: 'order' },
        { label: 'Добавил сотрудник', value: 'manual' },
      ],
      admin: { position: 'sidebar', readOnly: true },
    },
    {
      name: 'order',
      label: 'Заказ',
      type: 'relationship',
      relationTo: 'orders',
      index: true,
      admin: { position: 'sidebar', readOnly: true },
    },
    // Место в заказе: «<заказ>:<строка>:<номер слушателя>» — второй раз того же слушателя не заведём.
    { name: 'seatKey', type: 'text', unique: true, admin: { hidden: true } },
  ],
}

/**
 * Сертификаты учеников: отдельно от «Картинок и файлов» — те открыты всем. Файл отдают сотруднику
 * админки или самому ученику после проверки доступа (/api/cabinet/certificate). Имя файла в
 * хранилище — случайное, в адресах и журналах нет ФИО; исходное имя остаётся в поле.
 */
export const certificates: CollectionConfig = {
  slug: 'certificates',
  labels: { singular: 'Сертификат', plural: 'Сертификаты' },
  admin: {
    useAsTitle: 'title',
    hidden: true,
    description: 'Загружайте сертификаты в группе курса — у каждого ученика.',
  },
  upload: { staticDir: 'certificates', mimeTypes: ['application/pdf'] },
  access: { read: isEditor, create: isEditor, update: isEditor, delete: isAdmin },
  hooks: {
    beforeOperation: [
      ({ req, operation }) => {
        if ((operation !== 'create' && operation !== 'update') || !req.file) return
        req.context.certificateTitle = req.file.name
        req.file.name = `${randomUUID()}.pdf`
      },
    ],
    beforeChange: [
      ({ data, req }) => {
        const title = req.context.certificateTitle
        if (typeof title === 'string') data.title = title.slice(0, 200)
        return data
      },
    ],
  },
  fields: [
    { name: 'title', label: 'Файл', type: 'text', admin: { readOnly: true } },
    // Эти два поля добавляет хранилище S3; заданы здесь, чтобы таблица была одна при любом хранилище.
    { name: 'prefix', type: 'text', admin: { hidden: true } },
    { name: '_objectKey', type: 'text', admin: { hidden: true } },
  ],
}

/**
 * Коды и входы учеников. Это НЕ пользователи админки: отдельные таблицы, отдельная cookie, своя
 * проверка (src/lib/cabinet). Никому не видны и не правятся даже администратором: читает и пишет
 * только сервер. Сами коды и ключи не хранятся — только их отпечатки.
 */
const service = (slug: string, label: string, fields: Field[]): CollectionConfig => ({
  slug,
  labels: { singular: label, plural: label },
  admin: { hidden: true },
  access: { read: nobody, create: nobody, update: nobody, delete: nobody },
  fields: [
    { name: 'email', type: 'text', required: true, index: true },
    { name: 'expiresAt', type: 'date', required: true, index: true },
    ...fields,
  ],
})

export const studentCodes = service('student-codes', 'Коды входа учеников', [
  { name: 'codeHash', type: 'text', required: true },
  { name: 'attempts', type: 'number', required: true, defaultValue: 0 },
  { name: 'usedAt', type: 'date' },
  { name: 'clientHash', type: 'text', index: true },
  // Почты ещё не было на сайте: таким письмам — свой предел (src/domain/cabinetCode.mjs).
  { name: 'newcomer', type: 'checkbox', defaultValue: false },
])

export const studentSessions = service('student-sessions', 'Входы учеников', [
  { name: 'tokenHash', type: 'text', required: true, unique: true },
])

/** Неверные пароли за последние 15 минут: предел против подбора (src/lib/cabinet/password.ts). */
export const studentPasswordFails = service('student-password-fails', 'Ошибки пароля учеников', [
  { name: 'clientHash', type: 'text', index: true },
])
