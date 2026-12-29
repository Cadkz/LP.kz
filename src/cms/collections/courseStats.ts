import type { CollectionConfig } from 'payload'
import { isAdmin, isEditor } from '../access'

const nobody = () => false
const readOnly = { readOnly: true } as const
const counter = (name: string, label: string) =>
  ({ name, label, type: 'number', defaultValue: 0, admin: readOnly }) as const

/**
 * Интерес к курсу по дням (решение 07.12): сколько человек открыли страницу курса, нажали
 * увидели цену, положили курс в корзину и оформили заказ. Одна строка — курс за день (по Астане).
 * Пишет только сервер (/api/course-event и заказ), смотреть удобнее на странице админки
 * «Интерес к курсам» (сводка за период).
 */
export const courseStats: CollectionConfig = {
  slug: 'course-stats',
  labels: { singular: 'Интерес к курсу за день', plural: 'Интерес к курсам по дням' },
  admin: {
    useAsTitle: 'day',
    defaultColumns: ['day', 'course', 'views', 'peeks', 'adds', 'orders'],
    description:
      'Счётчики по дням. Сводка с долями — «Вернуть клиента» → «Интерес к курсам». Посетители без JavaScript и роботы поисковиков сюда не попадают.',
    hideAPIURL: true,
    // В меню не показываем: смотреть — сводкой «Интерес к курсам».
    hidden: true,
  },
  defaultSort: '-day',
  access: { read: isEditor, create: nobody, update: nobody, delete: isAdmin },
  indexes: [{ fields: ['course', 'day'], unique: true }],
  fields: [
    {
      name: 'course',
      label: 'Курс',
      type: 'relationship',
      relationTo: 'courses',
      // Не обязательное: удалённый курс оставляет строки без курса, удалению это не мешает.
      index: true,
      admin: readOnly,
    },
    {
      name: 'day',
      label: 'День (ГГГГ-ММ-ДД, Астана)',
      type: 'text',
      required: true,
      index: true,
      admin: readOnly,
    },
    {
      type: 'row',
      fields: [
        counter('views', 'Открыли страницу'),
        counter('peeks', 'Увидели цену'),
        counter('adds', 'В корзину'),
        counter('orders', 'Заказали'),
      ],
    },
  ],
}
