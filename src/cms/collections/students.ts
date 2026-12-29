import type { CollectionBeforeChangeHook, CollectionConfig, Field } from 'payload'
import type { Student } from '../../../payload-types'
import { isEmail, normalizeEmail } from '../../domain/cabinet.mjs'
import { dateToDay, dayToDate } from '../../domain/launchSync.mjs'
import { STUDENT_EMAILS_MAX } from '../../domain/student.mjs'
import { isAdmin, isEditor } from '../access'
import { textField } from '../fields'

const nobody = () => false
/** Текстовое поле с настройками вида в админке. */
const line = (name: string, label: string, admin: Record<string, unknown>, required = false) =>
  ({ ...textField(name, label, required), admin }) as Field
const emailCheck = (value: unknown) =>
  isEmail(normalizeEmail(value)) ? true : 'Проверьте почту: одна, вида name@mail.kz'

/** Почта входа всегда есть в списке почт: по нему сайт узнаёт человека. Повторы убираем. */
const beforeChange: CollectionBeforeChangeHook<Student> = ({ data, originalDoc }) => {
  const main = normalizeEmail(data.email ?? originalDoc?.email)
  data.email = main
  const rows = data.emails ?? originalDoc?.emails ?? []
  const seen = new Set<string>()
  data.emails = [{ email: main }, ...rows].flatMap((row) => {
    const email = normalizeEmail(row.email)
    if (!email || seen.has(email)) return []
    seen.add(email)
    return [{ ...(rows.find((item) => normalizeEmail(item.email) === email) ?? {}), email }]
  })
  if (data.birthday) data.birthday = dayToDate(dateToDay(data.birthday))
  return data
}

/**
 * Ученик с личным кабинетом (17.12.2026): регистрируется сам — почта, код из письма, ФИО,
 * пароль (с 18.12.2026) и согласие. Дальше входит почтой и паролем. Это НЕ пользователь админки. Что ему открыто, здесь не хранится: курсы и заказы
 * находятся по его почтам. Профиль правит он сам, сотрудник — почты и прежнее обучение.
 */
export const students: CollectionConfig = {
  slug: 'students',
  labels: { singular: 'Личный кабинет ученика', plural: 'Кто зарегистрировался' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'email', 'phone', 'city', 'createdAt'],
    listSearchableFields: ['name', 'email', 'phone'],
    description:
      'Кто завёл личный кабинет на сайте. Человек не видит свой курс — впишите почту, на которую он записан, в «Почты». Учился до нового сайта — добавьте курс и сертификат в «Прежнее обучение».',
  },
  defaultSort: '-createdAt',
  access: { read: isEditor, create: nobody, update: isEditor, delete: isAdmin },
  hooks: {
    beforeChange: [beforeChange],
    // Удалили человека — закрываются и его входы.
    afterDelete: [
      async ({ doc, req }) => {
        const emails = (doc.emails ?? []).map((row: { email: string }) => row.email)
        if (req.context?.merging || !emails.length) return
        for (const collection of [
          'student-sessions',
          'student-codes',
          'student-password-fails',
        ] as const)
          await req.payload.delete({
            collection,
            where: { email: { in: emails } },
            overrideAccess: true,
            req,
          })
      },
    ],
  },
  fields: [
    textField('name', 'ФИО', true),
    {
      type: 'row',
      fields: [
        {
          name: 'email',
          label: 'Почта (главная)',
          type: 'text',
          required: true,
          unique: true,
          index: true,
          validate: emailCheck,
          admin: { width: '50%' },
        },
        line('phone', 'Телефон', { width: '50%' }),
        line('city', 'Город', { width: '50%' }),
        {
          name: 'birthday',
          label: 'Дата рождения (по желанию)',
          type: 'date',
          admin: {
            width: '50%',
            date: { pickerAppearance: 'dayOnly', displayFormat: 'dd.MM.yyyy' },
          },
        },
      ],
    },
    {
      name: 'emails',
      label: 'Почты',
      type: 'array',
      maxRows: STUDENT_EMAILS_MAX,
      labels: { singular: 'Почта', plural: 'Почты' },
      admin: {
        description:
          'Курсы и заказы на любую из этих почт человек видит в своём кабинете и с любой может войти. Вписывайте только почту, которая точно его: она открывает доступ.',
      },
      fields: [
        {
          name: 'email',
          label: 'Почта',
          type: 'text',
          required: true,
          unique: true,
          validate: emailCheck,
        },
      ],
    },
    {
      name: 'pastCourses',
      label: 'Прежнее обучение (до нового сайта)',
      type: 'array',
      labels: { singular: 'Курс', plural: 'Курсы' },
      admin: { description: 'Видно ученику в разделе «Сертификаты».' },
      fields: [
        {
          type: 'row',
          fields: [
            line('title', 'Курс', { width: '60%' }, true),
            line('when', 'Когда учился', { width: '40%', placeholder: 'май 2023' }),
          ],
        },
        {
          name: 'certificate',
          label: 'Сертификат (PDF)',
          type: 'upload',
          relationTo: 'certificates',
        },
      ],
    },
    // Фото для кабинета (29.12.2026): маленькая картинка прямо в записи, поэтому открытого адреса у неё нет
    // и она удаляется вместе с кабинетом. Готовит src/lib/cabinet/avatar.ts.
    {
      name: 'avatar',
      type: 'text',
      admin: { hidden: true },
      access: { read: nobody, create: nobody, update: nobody },
    },
    // Пароль (18.12.2026): только отпечаток, скрыт от админки и API — src/lib/cabinet/password.ts.
    {
      name: 'passwordHash',
      type: 'text',
      hidden: true,
      access: { read: nobody, create: nobody, update: nobody },
    },
    {
      name: 'passwordSetAt',
      label: 'Пароль задан',
      type: 'date',
      access: { create: nobody, update: nobody },
      admin: {
        position: 'sidebar',
        readOnly: true,
        date: { pickerAppearance: 'dayAndTime', displayFormat: 'dd.MM.yyyy HH:mm' },
        description:
          'Сам пароль не виден никому. Пусто — ученик пароль ещё не задавал. Забыл пароль — пусть нажмёт «Забыли пароль?» на входе: придёт код на почту.',
      },
    },
    {
      name: 'news',
      label: 'Согласен получать новости и скидки',
      type: 'checkbox',
      defaultValue: false,
      admin: { position: 'sidebar', readOnly: true },
    },
    {
      name: 'consent',
      label: 'Согласие на обработку данных',
      type: 'group',
      admin: { position: 'sidebar' },
      fields: [
        { name: 'at', label: 'Когда', type: 'date', admin: { readOnly: true } },
        line('version', 'Версия текста', { readOnly: true }),
        {
          name: 'text',
          label: 'Текст, который видел ученик',
          type: 'textarea',
          admin: { readOnly: true },
        },
      ],
    },
  ],
}
