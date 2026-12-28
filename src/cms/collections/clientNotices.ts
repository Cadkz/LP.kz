import type { CollectionConfig } from 'payload'
import { isStaff } from '../access'
import { textField } from '../fields'

const nobody = () => false

export const NOTICE_KINDS = {
  move: 'Перенос или новое расписание',
  cancel: 'Группа отменена',
  restore: 'Группа снова состоится',
  transfer: 'Перевод в другую группу',
  refund: 'Возврат денег',
} as const
export type NoticeKind = keyof typeof NOTICE_KINDS

/**
 * Письма о переменах (аудит 28.12.2026, № 40): кому, о чём и кто отправил. Запись появляется до отправки,
 * ключ у неё один на человека и перемену — второе нажатие находит её и второго письма не шлёт. Создаёт и
 * меняет только сервер (src/lib/changes).
 */
export const clientNotices: CollectionConfig = {
  slug: 'client-notices',
  labels: { singular: 'Письмо о переменах', plural: 'Письма о переменах' },
  admin: {
    useAsTitle: 'subject',
    defaultColumns: ['subject', 'name', 'email', 'kind', 'state', 'sentAt', 'byName'],
    listSearchableFields: ['subject', 'name', 'email'],
    description:
      'Что и кому отправили о переносе, отмене, переводе и возврате. Отправить новое — в карточке группы или заказа.',
  },
  defaultSort: '-createdAt',
  access: { read: isStaff, create: nobody, update: nobody, delete: nobody },
  fields: [
    { name: 'subject', label: 'Тема', type: 'text' },
    {
      type: 'row',
      fields: [
        {
          name: 'kind',
          label: 'О чём',
          type: 'select',
          required: true,
          options: Object.entries(NOTICE_KINDS).map(([value, label]) => ({ value, label })),
        },
        {
          name: 'state',
          label: 'Состояние',
          type: 'select',
          required: true,
          index: true,
          options: [
            { label: 'Отправляется', value: 'sending' },
            { label: 'Отправлено', value: 'sent' },
            { label: 'Не ушло (ошибка)', value: 'failed' },
            { label: 'Сообщили сами, без письма', value: 'skipped' },
          ],
        },
        {
          name: 'sentAt',
          label: 'Когда',
          type: 'date',
          admin: { date: { pickerAppearance: 'dayAndTime' } },
        },
        textField('byName', 'Кто отправил'),
      ],
    },
    { type: 'row', fields: [textField('name', 'Кому'), textField('email', 'Почта')] },
    {
      type: 'row',
      fields: [
        { name: 'order', label: 'Заказ', type: 'relationship', relationTo: 'orders', index: true },
        {
          name: 'launch',
          label: 'Группа',
          type: 'relationship',
          relationTo: 'launches',
          index: true,
        },
      ],
    },
    { name: 'text', label: 'Текст письма', type: 'textarea', maxLength: 20_000 },
    { name: 'key', type: 'text', required: true, unique: true, admin: { hidden: true } },
    // Человек: почта, а без неё — телефон. По нему видно, кому о перемене уже сказали.
    { name: 'person', type: 'text', admin: { hidden: true } },
    // О какой перемене группы письмо (src/domain/launchChanges.mjs).
    { name: 'version', type: 'text', admin: { hidden: true } },
  ],
}
