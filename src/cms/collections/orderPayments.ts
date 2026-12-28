import type { CollectionConfig, Field } from 'payload'
import { CANCEL_LABELS, METHOD_LABELS, REFUND_PLACES } from '../../domain/orderMoney.mjs'
import { isStaff } from '../access'
import { textField } from '../fields'

const nobody = () => false
const options = (labels: Record<string, string>) =>
  Object.entries(labels).map(([value, label]) => ({ value, label }))

/** Почта об оплате клиенту по этой отметке. */
const MAIL: Field = {
  name: 'mail',
  label: 'Письмо клиенту',
  type: 'select',
  options: [
    { label: 'Отправлено', value: 'sent' },
    { label: 'Не отправлено (ошибка)', value: 'failed' },
    { label: 'Почты нет или почта сайта не настроена', value: 'off' },
  ],
}

/**
 * Отметки «Оплата получена» (15.12.2026): журнал того, что менеджер отметил вручную, — Kaspi,
 * рассрочка, счёт организации. Запись не правят и не удаляют: ошибочную отменяют с причиной, и она
 * остаётся в истории. Создаёт только сервер (src/lib/orderMoney). Оплаты картой — отдельно,
 * «Оплаты картой»: их подтверждает банк. Возвраты — такие же записи («Вернули клиенту»): возврат на карту
 * записывает только ответ банка.
 */
export const orderPayments: CollectionConfig = {
  slug: 'order-payments',
  labels: { singular: 'Отметка об оплате', plural: 'Отметки об оплате' },
  admin: {
    useAsTitle: 'orderNumber',
    defaultColumns: ['orderNumber', 'amount', 'method', 'state', 'markedByName', 'createdAt'],
    description:
      'Что менеджеры отметили вручную: Kaspi, рассрочка, счёт организации — и возвраты клиентам. Отметить, вернуть или отменить — в самом заказе.',
  },
  defaultSort: '-createdAt',
  access: { read: isStaff, create: nobody, update: nobody, delete: nobody },
  fields: [
    {
      type: 'row',
      fields: [
        textField('orderNumber', 'Заказ', true),
        {
          name: 'order',
          label: 'Заказ (ссылка)',
          type: 'relationship',
          relationTo: 'orders',
          index: true,
        },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'amount', label: 'Сумма, ₸', type: 'number', required: true },
        {
          name: 'what',
          label: 'Что это',
          type: 'select',
          required: true,
          options: [
            { label: 'Бронь', value: 'booking' },
            { label: 'Вся сумма или остаток', value: 'full' },
            { label: 'Другая сумма', value: 'other' },
            // Не пришло, а вернули клиенту — целиком или частью (аудит 28.12.2026, № 43).
            { label: 'Вернули клиенту', value: 'refund' },
          ],
        },
        {
          name: 'method',
          label: 'Чем заплатили или вернули',
          type: 'select',
          required: true,
          options: options(METHOD_LABELS),
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'state',
          label: 'Состояние',
          type: 'select',
          required: true,
          defaultValue: 'active',
          index: true,
          options: [
            { label: 'Действует', value: 'active' },
            { label: 'Отменена', value: 'cancelled' },
          ],
        },
        MAIL,
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'markedBy', label: 'Отметил', type: 'relationship', relationTo: 'users' },
        // Имя на момент отметки: учётную запись могут удалить или переименовать.
        textField('markedByName', 'Отметил (имя)', true),
      ],
    },
    {
      type: 'collapsible',
      label: 'Возврат',
      admin: { condition: (data) => data?.what === 'refund' },
      fields: [
        textField('reason', 'Причина возврата'),
        {
          name: 'place',
          label: 'Что с местом',
          type: 'select',
          options: options(REFUND_PLACES),
        },
        // На сколько меньше клиент теперь должен: за курс, от которого отказался, остаток не ждём.
        { name: 'waived', type: 'number', admin: { hidden: true } },
        // Строки заказа, от которых отказались с этим возвратом: отмена записи возвращает их обратно.
        { name: 'refusedItems', type: 'json', admin: { hidden: true } },
      ],
    },
    {
      type: 'collapsible',
      label: 'Отмена',
      admin: { condition: (data) => data?.state === 'cancelled' },
      fields: [
        {
          name: 'cancelKind',
          label: 'Почему отменили',
          type: 'select',
          options: options(CANCEL_LABELS),
        },
        textField('cancelReason', 'Причина'),
        textField('cancelledByName', 'Отменил'),
        {
          name: 'cancelledAt',
          label: 'Когда',
          type: 'date',
          admin: { date: { pickerAppearance: 'dayAndTime' } },
        },
      ],
    },
    // Ключ нажатия: то же нажатие второй раз (двойной клик, обрыв связи) новой записи не создаёт.
    { name: 'key', type: 'text', required: true, unique: true, admin: { hidden: true } },
  ],
}
