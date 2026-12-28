import type { CollectionConfig } from 'payload'
import { isAdmin, isStaff } from '../access'
import { textField } from '../fields'

const nobody = () => false

/** Состояние оплаты — одно для попытки и для заказа (у заказа «Не оплачен» вместо «Ждём оплату»). */
export const PAYMENT_STATES = [
  { label: 'Ждём оплату', value: 'new' },
  { label: 'Оплачено', value: 'paid' },
  { label: 'Не прошла', value: 'failed' },
  { label: 'Сумма не совпала — проверить', value: 'mismatch' },
  { label: 'Возврат', value: 'refunded' },
]

/**
 * Оплаты картой через Halyk ePay (этап 5): каждая попытка — своя запись со своим номером для
 * банка. Создаёт и меняет только сервер: «Оплачено» ставится после проверки статуса в банке
 * (сервер — сервер), не по возврату браузера. Секрет платежа в админке не показывается.
 */
export const payments: CollectionConfig = {
  slug: 'payments',
  labels: { singular: 'Оплата картой', plural: 'Оплаты картой' },
  admin: {
    useAsTitle: 'invoiceId',
    defaultColumns: ['invoiceId', 'orderNumber', 'amount', 'state', 'env', 'createdAt'],
    description:
      'Попытки оплаты картой (Halyk ePay). «Оплачено» ставит только подтверждение банка. Тестовые оплаты — с пометкой «Тестовый контур банка», денег за ними нет.',
  },
  defaultSort: '-createdAt',
  access: { read: isStaff, create: nobody, update: nobody, delete: isAdmin },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'invoiceId',
          label: 'Номер платежа в банке',
          type: 'text',
          required: true,
          unique: true,
          index: true,
        },
        textField('orderNumber', 'Заказ', true),
        {
          name: 'order',
          label: 'Заказ (ссылка)',
          type: 'relationship',
          relationTo: 'orders',
          // Не обязательно: удалённый (тестовый) заказ не должен ломаться об оплату — она остаётся.
          admin: { readOnly: true },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'amount', label: 'Сумма, ₸', type: 'number', required: true },
        {
          name: 'state',
          label: 'Состояние',
          type: 'select',
          required: true,
          defaultValue: 'new',
          index: true,
          options: PAYMENT_STATES,
        },
        {
          name: 'env',
          label: 'Контур банка',
          type: 'select',
          required: true,
          options: [
            { label: 'Тестовый контур банка', value: 'test' },
            { label: 'Рабочий (настоящие деньги)', value: 'live' },
          ],
        },
      ],
    },
    {
      type: 'row',
      fields: [
        textField('bankStatus', 'Статус в банке'),
        textField('cardMask', 'Карта'),
        textField('reference', 'RRN / номер операции'),
        textField('approvalCode', 'Код авторизации'),
      ],
    },
    textField('reason', 'Пояснение банка'),
    {
      name: 'refundedAmount',
      label: 'Из них банк вернул клиенту, ₸',
      type: 'number',
      admin: {
        condition: (data) => Boolean(data?.refundedAmount),
        description: 'Ставит только ответ банка: кнопка «Проверить возврат в банке» в заказе.',
      },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'paidAt',
          label: 'Оплачено',
          type: 'date',
          admin: { date: { pickerAppearance: 'dayAndTime' } },
        },
        {
          name: 'checkedAt',
          label: 'Проверено в банке',
          type: 'date',
          admin: { date: { pickerAppearance: 'dayAndTime' } },
        },
      ],
    },
    {
      type: 'collapsible',
      label: 'Служебные данные',
      admin: { initCollapsed: true },
      fields: [
        { name: 'secretHash', type: 'text', required: true, admin: { hidden: true } },
        textField('transactionId', 'Номер операции в ePay'),
        {
          name: 'notices',
          label: 'Уведомления банка (последние)',
          type: 'json',
          admin: { readOnly: true },
        },
      ],
    },
  ],
}
