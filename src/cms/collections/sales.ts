import type { CollectionBeforeChangeHook, CollectionConfig, Field } from 'payload'
import { normalizePromo } from '../../domain/promo.mjs'
import { isAdmin, isEditor } from '../access'
import { textField } from '../fields'

const nobody = () => false
const readOnly = { readOnly: true } as const

const sidebar = (field: Field): Field =>
  ({ ...field, admin: { ...('admin' in field ? field.admin : {}), position: 'sidebar' } }) as Field

/**
 * Брошенные корзины (GROWTH 3, 14.12.2026): человек вписал телефон в корзине, но заказ не
 * оформил. Пишет только сайт (/api/cart/draft); через час без заказа — письмо со ссылкой
 * «продолжить оформление» и лид менеджеру (src/lib/sales/drafts.ts).
 */
export const cartDrafts: CollectionConfig = {
  slug: 'cart-drafts',
  labels: { singular: 'Брошенная корзина', plural: 'Брошенные корзины' },
  access: { read: isEditor, create: nobody, update: nobody, delete: isAdmin },
  defaultSort: '-updatedAt',
  admin: {
    useAsTitle: 'phone',
    defaultColumns: ['phone', 'name', 'courses', 'total', 'state', 'updatedAt'],
    description:
      'Корзины, где вписали телефон, но заказ не оформили. Через час сайт пишет клиенту письмо «продолжить оформление» и ставит лид менеджеру с кнопкой WhatsApp. Оформил заказ — корзина отмечается «Оформлен заказ».',
  },
  fields: [
    sidebar({
      name: 'state',
      label: 'Состояние',
      type: 'select',
      required: true,
      defaultValue: 'open',
      options: [
        { label: 'Заполняет / ждём час', value: 'open' },
        { label: 'Напомнили, лид менеджеру', value: 'reminded' },
        { label: 'Оформлен заказ', value: 'ordered' },
      ],
      admin: readOnly,
    }),
    sidebar({
      name: 'mode',
      label: 'Режим сайта',
      type: 'select',
      options: [
        { label: 'Тестовая копия', value: 'demo' },
        { label: 'Рабочий сайт', value: 'live' },
      ],
      admin: readOnly,
    }),
    sidebar({
      name: 'order',
      label: 'Заказ',
      type: 'relationship',
      relationTo: 'orders',
      admin: readOnly,
    }),
    sidebar({
      name: 'remindedAt',
      label: 'Когда напомнили',
      type: 'date',
      admin: { ...readOnly, date: { pickerAppearance: 'dayAndTime' } },
    }),
    sidebar({
      name: 'mail',
      label: 'Письмо клиенту',
      type: 'select',
      options: [
        { label: 'Отправлено', value: 'sent' },
        { label: 'Не отправлено (ошибка)', value: 'failed' },
        { label: 'Нет почты', value: 'none' },
        { label: 'Почта сайта не настроена', value: 'off' },
      ],
      admin: readOnly,
    }),
    {
      type: 'row',
      fields: [
        { ...textField('phone', 'Телефон', true), index: true, admin: readOnly } as Field,
        { ...textField('name', 'Имя'), admin: readOnly } as Field,
        { ...textField('email', 'Почта'), admin: readOnly } as Field,
      ],
    },
    { ...textField('courses', 'Курсы'), admin: readOnly } as Field,
    {
      type: 'row',
      fields: [
        { name: 'total', label: 'Сумма корзины, ₸', type: 'number', admin: readOnly },
        {
          name: 'buyerType',
          label: 'Покупатель',
          type: 'select',
          options: [
            { label: 'Частное лицо', value: 'person' },
            { label: 'Организация', value: 'company' },
          ],
          admin: readOnly,
        },
        { ...textField('promo', 'Промокод'), admin: readOnly } as Field,
      ],
    },
    {
      type: 'collapsible',
      label: 'Служебные данные',
      admin: { initCollapsed: true },
      fields: [
        {
          name: 'token',
          label: 'Ключ корзины',
          type: 'text',
          unique: true,
          required: true,
          index: true,
          admin: readOnly,
        },
        { name: 'entries', label: 'Строки корзины', type: 'json', admin: readOnly },
        { ...textField('page', 'Страница'), admin: readOnly } as Field,
        { ...textField('clientHash', 'Отметка адреса'), admin: readOnly } as Field,
      ],
    },
  ],
}

/** Код — заглавными без пробелов, как его проверяет корзина. */
const promoBeforeChange: CollectionBeforeChangeHook = ({ data }) => {
  if (typeof data.code === 'string') data.code = normalizePromo(data.code) || data.code.trim()
  return data
}

/**
 * Промокоды (GROWTH 7, 14.12.2026): скидка с цены курса из расписания — процент или сумма с места,
 * срок, лимит заказов, при желании только на выбранные курсы. Использования считает сайт сам при
 * оформлении заказа; заказы с промокодом — в «Заказах» (столбец «Промокод»).
 */
export const promoCodes: CollectionConfig = {
  slug: 'promo-codes',
  labels: { singular: 'Промокод', plural: 'Промокоды' },
  access: { read: isEditor, create: isEditor, update: isEditor, delete: isAdmin },
  defaultSort: '-createdAt',
  hooks: { beforeChange: [promoBeforeChange] },
  admin: {
    useAsTitle: 'code',
    defaultColumns: ['code', 'kind', 'value', 'validUntil', 'uses', 'maxUses', 'active', 'note'],
    description:
      'Скидка уменьшает цену курса из расписания; наценка рассрочки, бонусы и бронь считаются от новой цены. Покупатель вводит код в корзине. Один промокод на заказ.',
  },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'code',
          label: 'Код',
          type: 'text',
          required: true,
          unique: true,
          index: true,
          admin: { description: 'Латиница и цифры, 3–30 знаков, например WEBINAR10.' },
          validate: (value: unknown) =>
            normalizePromo(value) ? true : 'Только латинские буквы, цифры, «-» и «_», 3–30 знаков',
        },
        {
          name: 'active',
          label: 'Действует',
          type: 'checkbox',
          defaultValue: true,
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'kind',
          label: 'Скидка',
          type: 'select',
          required: true,
          defaultValue: 'percent',
          options: [
            { label: 'Процент', value: 'percent' },
            { label: 'Сумма с каждого места, ₸', value: 'amount' },
          ],
        },
        {
          name: 'value',
          label: 'Размер (% или ₸)',
          type: 'number',
          required: true,
          min: 1,
          validate: (value: unknown, { siblingData }: { siblingData: { kind?: string } }) => {
            const n = Number(value)
            if (!Number.isFinite(n) || n < 1) return 'Укажите размер скидки'
            if (siblingData?.kind === 'percent' && n > 90) return 'Не больше 90 %'
            return true
          },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'validFrom',
          label: 'Действует с',
          type: 'date',
          admin: { date: { pickerAppearance: 'dayOnly', displayFormat: 'dd.MM.yyyy' } },
        },
        {
          name: 'validUntil',
          label: 'Действует по (включительно)',
          type: 'date',
          admin: { date: { pickerAppearance: 'dayOnly', displayFormat: 'dd.MM.yyyy' } },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'maxUses',
          label: 'Сколько заказов можно оформить',
          type: 'number',
          min: 1,
          admin: { description: 'Пусто — без лимита.' },
        },
        {
          name: 'uses',
          label: 'Оформлено заказов',
          type: 'number',
          defaultValue: 0,
          admin: { readOnly: true, description: 'Считает сайт.' },
        },
      ],
    },
    {
      name: 'courses',
      label: 'Только на эти курсы',
      type: 'relationship',
      relationTo: 'courses',
      hasMany: true,
      admin: { description: 'Пусто — на все курсы.' },
    },
    {
      name: 'note',
      label: 'Где раздаём',
      type: 'text',
      admin: { description: 'Например: вебинар GEO 30.01, реклама Instagram, партнёр ТОО «…».' },
    },
  ],
}
