import type { Field, GlobalConfig } from 'payload'
import { BOOKING_DEFAULTS, INSTALLMENT_DEFAULTS } from '../../domain/cart.mjs'
import { isEditor } from '../access'

const money = (name: string, label: string, defaultValue: number, description?: string): Field => ({
  name,
  label,
  type: 'number',
  required: true,
  min: 0,
  defaultValue,
  ...(description ? { admin: { description } } : {}),
})

/**
 * Оплата на сайте (решения 07.12): рассрочка Kaspi и бронь места. Одни настройки на все курсы;
 * у курса можно поставить свой срок рассрочки (акция) или «Без рассрочки» и галочку «Можно оплатить
 * сразу». Значения по умолчанию — ответы владельца 07.12.
 */
export const paymentSettings: GlobalConfig = {
  slug: 'payment-settings',
  label: 'Оплата: рассрочка и бронь',
  access: { read: () => true, update: isEditor },
  admin: {
    description:
      'Действует на все курсы сразу: корзина, страница курса (цена, в месяц, бонусы, бронь), сделка в Битрикс24. Цены курсов здесь не меняются — они из таблицы «Расписание курсов».',
  },
  fields: [
    {
      name: 'installment',
      label: 'Рассрочка Kaspi',
      type: 'group',
      admin: {
        description:
          'Наценка входит в цену курса для всех способов оплаты: на сайте цена = цена из расписания + наценка, платёж в месяц = цена / срок. Кто платит без рассрочки, получает наценку бонусами на следующие курсы («от … с учётом бонусов» на странице курса).',
      },
      fields: [
        {
          name: 'enabled',
          label: 'Предлагать рассрочку Kaspi на сайте',
          type: 'checkbox',
          defaultValue: INSTALLMENT_DEFAULTS.enabled,
        },
        {
          type: 'row',
          fields: [
            money(
              'minPrice',
              'Курсы от, ₸ за слушателя',
              INSTALLMENT_DEFAULTS.minPrice,
              'Дешевле — без рассрочки.',
            ),
            {
              name: 'months',
              label: 'Срок по умолчанию, мес.',
              type: 'number',
              required: true,
              min: 2,
              max: 60,
              defaultValue: INSTALLMENT_DEFAULTS.months,
              admin: { description: 'У курса можно поставить свой срок (акция).' },
            },
            {
              name: 'markup',
              label: 'Наценка рассрочки (и бонусы без неё), %',
              type: 'number',
              required: true,
              min: 0,
              max: 100,
              defaultValue: INSTALLMENT_DEFAULTS.markup,
              admin: { step: 0.1, description: 'Например, 15,5. Ноль — без наценки.' },
            },
          ],
        },
        {
          name: 'noMarkup',
          label: 'Без наценки — курсы по программам',
          type: 'array',
          labels: { singular: 'Слово', plural: 'Слова' },
          defaultValue: INSTALLMENT_DEFAULTS.noMarkup.map((word) => ({
            word: word === 'revit' ? 'Revit' : 'Civil 3D',
          })),
          admin: {
            description:
              'Если слово есть в названии курса или его программы (без учёта регистра) — рассрочка без наценки и без бонусов: цена как в расписании.',
          },
          fields: [{ name: 'word', label: 'Слово', type: 'text', required: true }],
        },
      ],
    },
    {
      name: 'booking',
      label: 'Бронь места',
      type: 'group',
      admin: {
        description:
          'Клиент может не платить сразу всю сумму, а забронировать место. Бронь входит в стоимость курса, остаток — до старта. Только у курсов с открытой записью; у резерва брони нет.',
      },
      fields: [
        {
          name: 'enabled',
          label: 'Предлагать бронь места',
          type: 'checkbox',
          defaultValue: BOOKING_DEFAULTS.enabled,
        },
        {
          type: 'row',
          fields: [
            money('threshold', 'Дорогие курсы — от, ₸', BOOKING_DEFAULTS.threshold),
            money('high', 'Бронь у дорогих, ₸ за место', BOOKING_DEFAULTS.high),
            money('low', 'Бронь у остальных, ₸ за место', BOOKING_DEFAULTS.low),
          ],
        },
        {
          name: 'cancelDays',
          label: 'Вернём всё, если откажутся не позже чем за, рабочих дней до старта',
          type: 'number',
          required: true,
          min: 0,
          max: 60,
          defaultValue: BOOKING_DEFAULTS.cancelDays,
          admin: {
            description:
              'Рабочие дни: без выходных и праздников Казахстана. Точную дату сайт считает сам и показывает в корзине, в письмах и в заказе. Позже — перенос или возврат за вычетом 20 % цены курса. Меняете число — поправьте и страницу «Правила возврата».',
          },
        },
      ],
    },
  ],
}
