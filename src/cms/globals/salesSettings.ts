import type { GlobalConfig } from 'payload'
import { ABANDON_AFTER_DEFAULT } from '../../domain/abandonedCart.mjs'
import { analyticsProblem } from '../../domain/analytics.mjs'
import { isEditor } from '../access'

const check =
  (kind: 'metrika' | 'ga4' | 'meta') =>
  (value: unknown): true | string =>
    analyticsProblem(kind, value) ?? true

/**
 * Продажи без менеджера (GROWTH, 14.12.2026): утренняя сводка, брошенные корзины, напоминания
 * перед стартом и номера счётчиков аналитики. Служебные отметки планировщика
 * (когда работал, когда ушла сводка) — внизу, только для чтения.
 */
export const salesSettings: GlobalConfig = {
  slug: 'sales-settings',
  label: 'Сводка, напоминания, аналитика',
  access: { read: isEditor, update: isEditor },
  admin: {
    description:
      'Автоматические письма, сводка и счётчики сайта. Письма уходят, только если настроена почта сайта, сводка в Telegram — если подключена группа («Настройки и связи» → «Telegram»). Всё это запускает планировщик (внизу).',
  },
  fields: [
    {
      name: 'summary',
      label: 'Утренняя сводка в 8:00',
      type: 'group',
      fields: [
        { name: 'enabled', label: 'Отправлять сводку', type: 'checkbox', defaultValue: true },
        {
          name: 'emails',
          label: 'Кому (почты через запятую)',
          type: 'textarea',
          admin: {
            description:
              'Оплаты, заказы, заявки и брошенные корзины со вчерашних 8:00. Приходит в Telegram-группу и на эти почты. Пусто — на почту компании из «Контакты и подвал».',
          },
        },
      ],
    },
    {
      name: 'abandoned',
      label: 'Брошенные корзины',
      type: 'group',
      fields: [
        {
          name: 'enabled',
          label: 'Писать клиенту и ставить лид менеджеру',
          type: 'checkbox',
          defaultValue: true,
        },
        {
          name: 'minutes',
          label: 'Через сколько минут без заказа',
          type: 'number',
          min: 30,
          max: 720,
          defaultValue: ABANDON_AFTER_DEFAULT,
        },
        {
          name: 'unpaid',
          label: 'Напоминать об оплате, если заказ оформлен картой, но не оплачен',
          type: 'checkbox',
          defaultValue: true,
        },
      ],
    },
    {
      name: 'reminders',
      label: 'Напоминания о старте курса',
      type: 'group',
      admin: {
        description:
          'Тем, чья оплата пришла (картой или отметил менеджер): накануне старта (с 8:00) и в день старта за 2 часа до начала — со ссылкой на занятие или адресом. Ссылку Zoom вписывают у запуска курса.',
      },
      fields: [
        { name: 'enabled', label: 'Отправлять напоминания', type: 'checkbox', defaultValue: true },
      ],
    },
    {
      name: 'analytics',
      label: 'Счётчики аналитики',
      type: 'group',
      admin: {
        description:
          'Вписать номер — счётчик появится на сайте (на тестовой копии тоже). События: просмотр курса, в корзину, оформление, заказ, оплата, заявка.',
      },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'metrika',
              label: 'Яндекс Метрика: номер счётчика',
              type: 'text',
              validate: check('metrika'),
              admin: { placeholder: '98765432' },
            },
            {
              name: 'ga4',
              label: 'Google Analytics 4: идентификатор',
              type: 'text',
              validate: check('ga4'),
              admin: { placeholder: 'G-XXXXXXXXXX' },
            },
            {
              name: 'meta',
              label: 'Пиксель Meta (Facebook, Instagram)',
              type: 'text',
              validate: check('meta'),
              admin: { placeholder: '123456789012345' },
            },
          ],
        },
      ],
    },
    {
      name: 'service',
      label: 'Планировщик',
      type: 'group',
      admin: {
        description:
          'Планировщик запускается внешним сервисом раз в 10 минут (настройка — docs/HANDOFF.md) и раз в сутки самим Vercel. Если «Последний запуск» старше получаса — внешний сервис не работает.',
      },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'lastTickAt',
              label: 'Последний запуск',
              type: 'date',
              admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime' } },
            },
            {
              name: 'lastTickResult',
              label: 'Что сделал',
              type: 'text',
              admin: { readOnly: true },
            },
            {
              name: 'summaryDay',
              label: 'Сводка отправлена за',
              type: 'text',
              admin: { readOnly: true },
            },
          ],
        },
      ],
    },
  ],
}
