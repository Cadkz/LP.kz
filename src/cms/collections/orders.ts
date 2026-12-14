import type { CollectionConfig, Field } from 'payload'
import { isAdmin, isEditor } from '../access'
import { textField } from '../fields'
import { PAYMENT_STATES } from './payments'

const nobody = () => false
const readOnly = { readOnly: true } as const

const relation = (name: string, label: string, relationTo: string): Field =>
  ({ name, label, type: 'relationship', relationTo, admin: readOnly }) as Field

const PAYMENT_OPTIONS = [
  { label: 'Kaspi.kz', value: 'kaspi' },
  { label: 'Рассрочка Kaspi', value: 'kaspi-credit' },
  { label: 'Картой онлайн', value: 'card' },
  { label: 'Счёт на оплату', value: 'invoice' },
  { label: 'Без оплаты (резерв или заявка)', value: 'none' },
]

const PATH_OPTIONS = [
  { label: 'Оплата сразу', value: 'pay' },
  { label: 'После подтверждения менеджера', value: 'confirm' },
  { label: 'Резерв, без оплаты', value: 'reserve' },
  { label: 'Заявка, дата не назначена', value: 'request' },
]

const listenersField = (label: string): Field => ({
  name: 'listeners',
  label,
  type: 'array',
  labels: { singular: 'Слушатель', plural: 'Слушатели' },
  fields: [
    {
      type: 'row',
      fields: [
        textField('name', 'ФИО', true),
        textField('phone', 'Телефон', true),
        textField('email', 'Почта', true),
      ],
    },
  ],
})

/** Курс в заказе из корзины: путь, запуск, места, цена, полностью или бронь, деньги, слушатели. */
const items: Field = {
  name: 'items',
  label: 'Курсы в заказе',
  type: 'array',
  labels: { singular: 'Курс', plural: 'Курсы' },
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'path', label: 'Путь', type: 'select', required: true, options: PATH_OPTIONS },
        relation('course', 'Курс', 'courses'),
        relation('launch', 'Запуск', 'launches'),
      ],
    },
    textField('courseTitle', 'Курс (как был назван)', true),
    textField('launchText', 'Запуск (как был показан)'),
    {
      type: 'row',
      fields: [
        { name: 'seats', label: 'Мест / человек', type: 'number', required: true },
        { name: 'price', label: 'Цена за слушателя, ₸', type: 'number' },
        {
          name: 'mode',
          label: 'Как платит',
          type: 'select',
          options: [
            { label: 'Полностью', value: 'full' },
            { label: 'Бронь места', value: 'booking' },
          ],
        },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'due', label: 'К оплате по строке, ₸', type: 'number' },
        { name: 'rest', label: 'Остаток до старта, ₸', type: 'number' },
        { name: 'installmentMonthly', label: 'Рассрочка: в месяц, ₸', type: 'number' },
        { name: 'installmentMonths', label: 'Рассрочка, мес.', type: 'number' },
        { name: 'bonus', label: 'Бонусы клиенту, ₸', type: 'number' },
      ],
    },
    { name: 'launchSnapshot', label: 'Запуск для счёта', type: 'json', admin: { hidden: true } },
    listenersField('Слушатели (для сертификатов)'),
  ],
}

/** Поля заказа на один курс (до корзины, 04–07.12): видны только у таких заказов. */
const single = (field: Field): Field =>
  ({
    ...field,
    admin: {
      ...('admin' in field ? field.admin : {}),
      condition: (data: { items?: unknown[] }) => !data?.items?.length,
    },
  }) as Field

/** Покупатель: физлицо или организация (у организации — название, БИН, юридический адрес). */
const buyer: Field = {
  name: 'buyer',
  label: 'Покупатель',
  type: 'group',
  fields: [
    {
      name: 'type',
      label: 'Кто покупает',
      type: 'select',
      required: true,
      options: [
        { label: 'Физическое лицо', value: 'person' },
        { label: 'Организация', value: 'company' },
      ],
    },
    {
      type: 'row',
      fields: [
        textField('name', 'ФИО / контактное лицо', true),
        textField('phone', 'Телефон', true),
        textField('email', 'Почта'),
      ],
    },
    {
      type: 'row',
      fields: [
        textField('company', 'Организация'),
        textField('bin', 'БИН'),
        textField('address', 'Юридический адрес'),
      ],
    },
  ],
}

/**
 * Заказы с сайта (этап 4, с 07.12 — из корзины): неизменяемый снимок того, что видел покупатель —
 * курсы с путями, запусками, ценами, местами, бронью и слушателями, способ оплаты. Создаёт только
 * сервер (/api/cart) вместе с записью очереди передачи сделкой в Битрикс24 — одной транзакцией.
 */
export const orders: CollectionConfig = {
  slug: 'orders',
  labels: { singular: 'Заказ', plural: 'Заказы' },
  admin: {
    useAsTitle: 'number',
    defaultColumns: [
      'number',
      'createdAt',
      'total',
      'payNow',
      'payment',
      'paymentState',
      'promoCode',
      'buyer.name',
    ],
    description:
      'Заказы с сайта. Менеджеры работают с ними в Битрикс24 (сделки); здесь — неизменяемая копия заказа и счёт на оплату. Состояние передачи — «Сервис» → «Битрикс24 и заявки».',
  },
  defaultSort: '-createdAt',
  access: { read: isEditor, create: nobody, update: nobody, delete: isAdmin },
  fields: [
    { name: 'number', label: 'Номер', type: 'text', unique: true, required: true, index: true },
    {
      name: 'invoiceLink',
      type: 'ui',
      admin: {
        components: { Field: '/components/OrderInvoiceLink/OrderInvoiceLink#OrderInvoiceLink' },
      },
    },
    {
      name: 'mode',
      label: 'Режим сайта',
      type: 'select',
      required: true,
      options: [
        { label: 'Тестовая копия', value: 'demo' },
        { label: 'Рабочий сайт', value: 'live' },
      ],
      admin: { position: 'sidebar' },
    },
    {
      name: 'paymentState',
      label: 'Оплата картой',
      type: 'select',
      options: PAYMENT_STATES.map((option) =>
        option.value === 'new' ? { ...option, label: 'Не оплачен' } : option,
      ),
      admin: {
        position: 'sidebar',
        description:
          'Ставит сайт после подтверждения банка (Halyk ePay). Попытки оплаты — «Оплаты картой».',
      },
    },
    {
      name: 'paidAmount',
      label: 'Оплачено картой, ₸',
      type: 'number',
      admin: { position: 'sidebar' },
    },
    {
      name: 'promoCode',
      label: 'Промокод',
      type: 'text',
      index: true,
      admin: { position: 'sidebar' },
    },
    {
      name: 'promoDiscount',
      label: 'Скидка по промокоду, ₸',
      type: 'number',
      admin: { position: 'sidebar' },
    },
    {
      name: 'payReminderAt',
      label: 'Напомнили об оплате',
      type: 'date',
      admin: {
        position: 'sidebar',
        date: { pickerAppearance: 'dayAndTime' },
        description:
          'Оформлен картой, но не оплачен — через час сайт пишет клиенту ссылку на оплату.',
      },
    },
    // Напоминания о старте: «<ID запуска>:day» / «<ID запуска>:soon» → когда отправлено.
    { name: 'reminders', type: 'json', admin: { hidden: true } },
    {
      name: 'paidAt',
      label: 'Когда оплачено',
      type: 'date',
      admin: { position: 'sidebar', date: { pickerAppearance: 'dayAndTime' } },
    },
    items,
    {
      type: 'row',
      fields: [
        { name: 'payNow', label: 'Сразу, ₸', type: 'number' },
        { name: 'afterConfirm', label: 'После подтверждения, ₸', type: 'number' },
        { name: 'rest', label: 'Остаток по броням до старта, ₸', type: 'number' },
        { name: 'total', label: 'Всего по заказу, ₸', type: 'number', required: true },
        {
          name: 'bonus',
          label: 'Бонусы клиенту, ₸',
          type: 'number',
          admin: {
            description:
              'Оплата без рассрочки (решение 08.12): начислить после полной оплаты. Пока нет личного кабинета — учитывает менеджер.',
          },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'payment',
          label: 'Способ оплаты',
          type: 'select',
          required: true,
          options: PAYMENT_OPTIONS,
        },
        single({ name: 'installmentMonths', label: 'Рассрочка, мес.', type: 'number' }),
        single({ name: 'installmentMonthly', label: 'Платёж в месяц, ₸', type: 'number' }),
      ],
    },
    {
      type: 'collapsible',
      label: 'Заказ на один курс (до корзины)',
      admin: { condition: (data) => !data?.items?.length },
      fields: [
        {
          type: 'row',
          fields: [relation('course', 'Курс', 'courses'), relation('launch', 'Запуск', 'launches')],
        },
        textField('courseTitle', 'Курс (как был назван)'),
        textField('launchText', 'Запуск (как был показан)'),
        {
          type: 'row',
          fields: [
            { name: 'seats', label: 'Мест', type: 'number' },
            { name: 'price', label: 'Цена за слушателя, ₸', type: 'number' },
          ],
        },
        listenersField('Слушатели (для сертификатов)'),
      ],
    },
    buyer,
    { name: 'comment', label: 'Комментарий покупателя', type: 'textarea' },
    textField('page', 'Страница'),
    {
      name: 'mail',
      label: 'Письмо покупателю',
      type: 'select',
      options: [
        { label: 'Отправлено', value: 'sent' },
        { label: 'Не отправлено (ошибка)', value: 'failed' },
        { label: 'Почта сайта не настроена', value: 'off' },
      ],
      admin: { position: 'sidebar' },
    },
    {
      name: 'consent',
      label: 'Согласие с офертой и на обработку данных',
      type: 'group',
      fields: [
        { name: 'accepted', label: 'Дано', type: 'checkbox' },
        { name: 'at', label: 'Когда', type: 'date' },
        textField('version', 'Версия текста'),
        { name: 'text', label: 'Текст, который видел покупатель', type: 'textarea' },
      ],
    },
    {
      type: 'collapsible',
      label: 'Служебные данные',
      admin: { initCollapsed: true },
      fields: [
        {
          name: 'idempotencyKey',
          label: 'Ключ повтора',
          type: 'text',
          unique: true,
          required: true,
        },
        textField('fingerprint', 'Отпечаток данных формы'),
        {
          name: 'launchSnapshot',
          label: 'Запуск для счёта (код, даты, формат)',
          type: 'json',
          admin: readOnly,
        },
        textField('invoiceToken', 'Ключ ссылки на счёт'),
        textField('clientHash', 'Отметка адреса (для лимита частоты)'),
      ],
    },
  ],
}
