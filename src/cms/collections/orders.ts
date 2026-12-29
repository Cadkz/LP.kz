import type { CollectionConfig, Field } from 'payload'
import { MONEY_LABELS } from '../../domain/orderMoney.mjs'
import { isAdmin, isStaff } from '../access'
import { moneyField, textField } from '../fields'
import { PAYMENT_STATES } from './payments'

const nobody = () => false
const readOnly = { readOnly: true } as const
/** В карточке заказа эти цифры показывает блок «Оплата», поле нужно для списка и отбора. */
const hiddenInForm = { components: { Field: false } } as const
/** Поля оплаты картой — только у заказов, которые платят картой. */
const byCard = (data: { payment?: string; paymentState?: string | null }) =>
  data?.payment === 'card' || Boolean(data?.paymentState)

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
        relation('launch', 'Группа', 'launches'),
      ],
    },
    textField('courseTitle', 'Курс (как был назван)', true),
    textField('launchText', 'Даты группы (как были показаны)'),
    {
      type: 'row',
      fields: [
        { name: 'seats', label: 'Мест / человек', type: 'number', required: true },
        moneyField('price', 'Цена за слушателя, ₸'),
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
        moneyField('due', 'К оплате по строке, ₸'),
        moneyField('rest', 'Остаток до старта, ₸'),
        moneyField('installmentMonthly', 'Рассрочка: в месяц, ₸'),
        { name: 'installmentMonths', label: 'Рассрочка, мес.', type: 'number' },
        moneyField('bonus', 'Бонусы клиенту, ₸'),
      ],
    },
    { name: 'launchSnapshot', label: 'Группа для счёта', type: 'json', admin: { hidden: true } },
    {
      // Клиент отказался от этого курса, деньги вернули: места, уроков и напоминаний больше нет.
      name: 'refusedAt',
      label: 'Отказался от курса',
      type: 'date',
      admin: { readOnly: true, condition: (_, item) => Boolean(item?.refusedAt) },
    },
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

/** Поля организации: у частного лица они всегда пустые. */
const ofCompany = (field: Field): Field =>
  ({
    ...field,
    admin: { condition: (_: unknown, buyer?: { type?: string }) => buyer?.type === 'company' },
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
        ofCompany(textField('company', 'Организация')),
        ofCompany(textField('bin', 'БИН')),
        ofCompany(textField('address', 'Юридический адрес')),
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
      'courses',
      'buyer.name',
      'buyer.phone',
      'moneyState',
      'total',
      'leftToPay',
    ],
    // Клиент звонит — ищут по имени, телефону или почте, номера заказа он не помнит.
    listSearchableFields: ['number', 'buyer.name', 'buyer.phone', 'buyer.email', 'buyer.company'],
    components: {
      beforeListTable: ['/components/OrderFilters/OrderFilters#OrderFilters'],
    },
    description:
      'Заказы с сайта. Менеджеры работают с ними в Битрикс24 (сделки); здесь — неизменяемая копия заказа, счёт и отметка об оплате: Kaspi, рассрочку и счёт отмечает менеджер, карту — банк. «Без оплаты» — резерв и заявки из корзины. Состояние передачи — «Настройки и связи» → «Битрикс24».',
  },
  defaultSort: '-createdAt',
  access: { read: isStaff, create: nobody, update: nobody, delete: isAdmin },
  fields: [
    // Кто и как связаться — первым: за этим карточку и открывают (аудит 28.12.2026, № 45).
    buyer,
    {
      name: 'comment',
      label: 'Комментарий покупателя',
      type: 'textarea',
      admin: { condition: (data) => Boolean(data?.comment) },
    },
    {
      // Деньги по заказу и кнопка «Оплата получена» (15.12.2026): данные берёт сама у сервера.
      name: 'moneyPanel',
      type: 'ui',
      admin: { components: { Field: '/components/OrderMoney/OrderMoney#OrderMoney' } },
    },
    {
      // Перевод в другую группу и письма о переменах (аудит 28.12.2026, № 40, 41, 43).
      name: 'changesPanel',
      type: 'ui',
      admin: { components: { Field: '/components/OrderChanges/OrderChanges#OrderChanges' } },
    },
    {
      // Только колонка списка: названия курсов заказа (№ 44).
      name: 'courses',
      label: 'Курс',
      type: 'ui',
      admin: {
        components: {
          Field: false,
          Cell: '/components/OrderCoursesCell/OrderCoursesCell#OrderCoursesCell',
        },
      },
    },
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
      // Считает только сервер (src/domain/orderMoney.mjs): банк и отметки менеджера вместе.
      name: 'moneyState',
      label: 'Оплата',
      type: 'select',
      index: true,
      options: Object.entries(MONEY_LABELS).map(([value, label]) => ({ value, label })),
      admin: hiddenInForm,
    },
    moneyField('received', 'Оплачено всего, ₸', { admin: hiddenInForm }),
    moneyField('leftToPay', 'Осталось оплатить, ₸', { admin: hiddenInForm }),
    {
      name: 'paymentState',
      label: 'Оплата картой',
      type: 'select',
      options: PAYMENT_STATES.map((option) =>
        option.value === 'new' ? { ...option, label: 'Не оплачен' } : option,
      ),
      admin: {
        position: 'sidebar',
        condition: byCard,
        description:
          'Ставит сайт после подтверждения банка (Halyk ePay). Попытки оплаты — «Оплаты картой».',
      },
    },
    moneyField('paidAmount', 'Оплачено картой, ₸', {
      admin: { position: 'sidebar', condition: byCard },
    }),
    {
      name: 'promoCode',
      label: 'Промокод',
      type: 'text',
      index: true,
      admin: { position: 'sidebar', condition: (data) => Boolean(data?.promoCode) },
    },
    moneyField('promoDiscount', 'Скидка по промокоду, ₸', {
      admin: { position: 'sidebar', condition: (data) => Boolean(data?.promoCode) },
    }),
    {
      name: 'payReminderAt',
      label: 'Напомнили об оплате',
      type: 'date',
      admin: {
        position: 'sidebar',
        condition: byCard,
        date: { pickerAppearance: 'dayAndTime' },
        description:
          'Оформлен картой, но не оплачен — через час сайт пишет клиенту ссылку на оплату.',
      },
    },
    {
      name: 'kaspiAskedAt',
      label: 'Попросил счёт в Kaspi вместо карты',
      type: 'date',
      admin: {
        position: 'sidebar',
        condition: (data) => Boolean(data?.kaspiAskedAt),
        date: { pickerAppearance: 'dayAndTime' },
        description:
          'Картой не получилось — клиент сам попросил счёт в Kaspi.kz на этот же заказ. Картой заказ больше не оплатить.',
      },
    },
    // Напоминания о старте: «<ID запуска>:day» / «<ID запуска>:soon» → когда отправлено.
    { name: 'reminders', type: 'json', admin: { hidden: true } },
    {
      name: 'paidAt',
      label: 'Когда оплачено картой',
      type: 'date',
      admin: {
        position: 'sidebar',
        condition: byCard,
        date: { pickerAppearance: 'dayAndTime' },
      },
    },
    // «Заказ не состоялся»: закрыт менеджером с причиной — видно в блоке «Оплата».
    { name: 'closedAt', type: 'date', admin: { hidden: true } },
    { name: 'closedBy', type: 'text', admin: { hidden: true } },
    { name: 'closeReason', type: 'text', admin: { hidden: true } },
    // Сколько мест сайт снял у групп за этот заказ: [{ launch, seats, item }]. Пусто — ещё не снимал.
    { name: 'seatsTaken', type: 'json', admin: { hidden: true } },
    // Переводы в другую группу: кто, когда, откуда и куда (src/lib/changes/transfer.ts).
    { name: 'transfers', type: 'json', admin: { hidden: true } },
    items,
    {
      type: 'row',
      fields: [
        moneyField('payNow', 'Сразу, ₸'),
        moneyField('afterConfirm', 'После подтверждения, ₸'),
        moneyField('rest', 'Остаток по броням до старта, ₸'),
        moneyField('total', 'Всего по заказу, ₸', { required: true }),
        moneyField('bonus', 'Бонусы клиенту, ₸', {
          admin: {
            description:
              'Появятся у клиента в личном кабинете сами, когда заказ оплатят полностью и без рассрочки. Списать бонусы — «Оплата получена», способ «Бонусы».',
          },
        }),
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
        single(moneyField('installmentMonthly', 'Платёж в месяц, ₸')),
      ],
    },
    {
      type: 'collapsible',
      label: 'Заказ на один курс (до корзины)',
      admin: { condition: (data) => !data?.items?.length },
      fields: [
        {
          type: 'row',
          fields: [relation('course', 'Курс', 'courses'), relation('launch', 'Группа', 'launches')],
        },
        textField('courseTitle', 'Курс (как был назван)'),
        textField('launchText', 'Даты группы (как были показаны)'),
        {
          type: 'row',
          fields: [
            { name: 'seats', label: 'Мест', type: 'number' },
            moneyField('price', 'Цена за слушателя, ₸'),
          ],
        },
        listenersField('Слушатели (для сертификатов)'),
      ],
    },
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
        {
          name: 'at',
          label: 'Когда',
          type: 'date',
          admin: { date: { pickerAppearance: 'dayAndTime', displayFormat: 'dd.MM.yyyy HH:mm' } },
        },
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
          label: 'Группа для счёта (код, даты, формат)',
          type: 'json',
          // Показ поля тянул редактор кода с чужого сервера при каждом открытии заказа.
          admin: { hidden: true },
        },
        textField('invoiceToken', 'Ключ ссылки на счёт'),
        textField('clientHash', 'Отметка адреса (для лимита частоты)'),
      ],
    },
  ],
}
