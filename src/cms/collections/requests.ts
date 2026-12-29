import type { CollectionConfig, Field } from 'payload'
import { isAdmin, isEditor, isStaff } from '../access'
import { textField } from '../fields'

const nobody = () => false
const readOnly = { readOnly: true } as const

const relation = (name: string, label: string, relationTo: string): Field =>
  ({ name, label, type: 'relationship', relationTo, admin: readOnly }) as Field

/**
 * Заявки с сайта (этап 3): запись на курс, резерв, корпоративный запуск, вопрос. Создаёт только
 * сервер (/api/request) вместе с записью очереди передачи в Битрикс24 — одной транзакцией.
 */
export const courseRequests: CollectionConfig = {
  slug: 'course-requests',
  labels: { singular: 'Заявка', plural: 'Заявки' },
  admin: {
    useAsTitle: 'number',
    defaultColumns: ['number', 'createdAt', 'kind', 'courseTitle', 'contactName', 'contactPhone'],
    description:
      'Заявки с сайта. Менеджеры работают с ними в Битрикс24 (лиды); здесь — копия на случай, если связь с Битрикс24 не сработала. Состояние передачи — «Настройки и связи» → «Битрикс24».',
  },
  defaultSort: '-createdAt',
  access: { read: isStaff, create: nobody, update: nobody, delete: isAdmin },
  fields: [
    // Кто, как связаться и что спросил — первым (аудит 28.12.2026, № 45).
    {
      type: 'row',
      fields: [
        textField('contactName', 'Имя', true),
        textField('contactPhone', 'Телефон', true),
        textField('contactEmail', 'Почта'),
      ],
    },
    textField('company', 'Организация'),
    { name: 'comment', label: 'Комментарий или вопрос', type: 'textarea' },
    { name: 'number', label: 'Номер', type: 'text', unique: true, required: true, index: true },
    {
      name: 'kind',
      label: 'Что нужно',
      type: 'select',
      required: true,
      options: [
        { label: 'Запись на курс', value: 'signup' },
        { label: 'Резерв', value: 'reserve' },
        { label: 'Обучение сотрудников', value: 'corporate' },
        { label: 'Вопрос', value: 'question' },
        { label: 'Программа курса (скачал PDF)', value: 'program' },
      ],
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
    },
    {
      type: 'row',
      fields: [relation('course', 'Курс', 'courses'), relation('launch', 'Группа', 'launches')],
    },
    textField('courseTitle', 'Курс (как был назван)'),
    textField('launchText', 'Даты группы (как были показаны)'),
    { name: 'seats', label: 'Мест / человек в группе', type: 'number' },
    textField('button', 'Нажатая кнопка'),
    textField('page', 'Страница'),
    {
      name: 'consent',
      label: 'Согласие на обработку данных',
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
        { name: 'text', label: 'Текст, который видел клиент', type: 'textarea' },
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
        textField('clientHash', 'Отметка адреса (для лимита частоты)'),
      ],
    },
  ],
}

/**
 * Очередь передачи в Битрикс24 (как на cad.kz): заявка — лидом, заказ — сделкой. Запись
 * появляется вместе с заявкой или заказом.
 */
export const crmDeliveries: CollectionConfig = {
  slug: 'crm-deliveries',
  labels: { singular: 'Передача в Битрикс24', plural: 'Передача в Битрикс24' },
  admin: {
    hidden: true,
    useAsTitle: 'idempotencyKey',
    defaultColumns: ['request', 'state', 'attempts', 'updatedAt'],
  },
  defaultSort: '-createdAt',
  access: { read: isAdmin, create: nobody, update: nobody, delete: nobody },
  fields: [
    { name: 'idempotencyKey', label: 'Ключ повтора', type: 'text', unique: true, required: true },
    relation('request', 'Заявка', 'course-requests'),
    relation('order', 'Заказ', 'orders'),
    relation('payment', 'Оплата картой', 'payments'),
    {
      name: 'state',
      label: 'Состояние',
      type: 'select',
      required: true,
      defaultValue: 'pending',
      index: true,
      options: [
        { label: 'Ждёт отправки', value: 'pending' },
        { label: 'Отправляется', value: 'processing' },
        { label: 'Не отправлено: Битрикс24 не подключён', value: 'not-sent-demo' },
        { label: 'Отправлено', value: 'sent' },
        { label: 'Ошибка, будет повтор', value: 'failed' },
        { label: 'Попытки закончились', value: 'dead' },
      ],
    },
    { name: 'attempts', label: 'Попыток', type: 'number', defaultValue: 0 },
    { name: 'nextAttemptAt', label: 'Следующая попытка', type: 'date' },
    { name: 'ambiguous', label: 'Итог прошлой попытки неясен', type: 'checkbox' },
    textField('lastError', 'Последняя ошибка'),
    textField('externalId', 'Номер лида или сделки в Битрикс24'),
    { name: 'snapshot', label: 'Данные для Битрикс24', type: 'json', required: true },
  ],
}

const STEP_OPTIONS = [
  { label: 'Ждёт', value: 'pending' },
  { label: 'Сделано', value: 'sent' },
  { label: 'Ошибка, будет повтор', value: 'failed' },
  { label: 'Не настроено', value: 'off' },
]

/**
 * Подписка на открытие записи: человек записался в резерв (старт дальше 3 месяцев). Когда у курса
 * откроется запись, сайт отправит ему письмо и поставит менеджеру дело в лиде. Создаёт сервер
 * вместе с заявкой; администратор может отменить подписку (статус «Отменена»).
 */
export const courseSubscriptions: CollectionConfig = {
  slug: 'course-subscriptions',
  labels: { singular: 'Ждёт открытия записи', plural: 'Ждут открытия записи' },
  admin: {
    useAsTitle: 'email',
    defaultColumns: ['email', 'course', 'status', 'openedAt', 'mail', 'task'],
    description:
      'Резерв: когда у курса откроется запись, сайт сам отправит письмо человеку и поставит дело менеджеру в лиде (заявка) или в сделке (заказ из корзины). Проверка — каждую ночь и кнопкой на странице «Битрикс24 и заявки».',
  },
  defaultSort: '-createdAt',
  access: { read: isEditor, create: nobody, update: isAdmin, delete: isAdmin },
  fields: [
    {
      name: 'status',
      label: 'Статус',
      type: 'select',
      required: true,
      defaultValue: 'waiting',
      index: true,
      options: [
        { label: 'Ждёт открытия записи', value: 'waiting' },
        { label: 'Запись открылась', value: 'opened' },
        { label: 'Отменена', value: 'cancelled' },
      ],
      admin: { position: 'sidebar' },
    },
    relation('course', 'Курс', 'courses'),
    relation('launch', 'Группа, на которую вставал в резерв', 'launches'),
    relation('request', 'Заявка', 'course-requests'),
    relation('order', 'Заказ из корзины', 'orders'),
    { ...textField('email', 'Почта', true), admin: readOnly } as Field,
    { ...textField('name', 'Имя', true), admin: readOnly } as Field,
    { ...textField('phone', 'Телефон', true), admin: readOnly } as Field,
    {
      type: 'collapsible',
      label: 'Когда открылась запись',
      fields: [
        { name: 'openedAt', label: 'Когда', type: 'date', admin: readOnly },
        relation('openedLaunch', 'Открывшаяся группа', 'launches'),
        {
          type: 'row',
          fields: [
            {
              name: 'mail',
              label: 'Письмо человеку',
              type: 'select',
              options: STEP_OPTIONS,
              admin: readOnly,
            },
            { name: 'mailTries', label: 'Попыток', type: 'number', admin: readOnly },
            {
              name: 'task',
              label: 'Дело менеджеру',
              type: 'select',
              options: STEP_OPTIONS,
              admin: readOnly,
            },
            { name: 'taskTries', label: 'Попыток', type: 'number', admin: readOnly },
          ],
        },
        { ...textField('lastError', 'Последняя ошибка'), admin: readOnly } as Field,
      ],
    },
  ],
}
