import type { CollectionConfig } from 'payload'
import { isAdmin } from '../access'
import { textField } from '../fields'

const nobody = () => false

/**
 * Очередь уведомлений в Telegram-группу (15.12.2026): сообщение сначала записывается, потом
 * отправляется; не вышло — планировщик повторит (src/lib/telegram/queue.ts). Ключ события не даёт
 * прислать одно и то же дважды. Старше 30 дней удаляются. Скрыто из меню: состояние — «Настройки и связи» →
 * «Telegram».
 */
export const telegramMessages: CollectionConfig = {
  slug: 'telegram-messages',
  labels: { singular: 'Сообщение в Telegram', plural: 'Сообщения в Telegram' },
  admin: { hidden: true, useAsTitle: 'key' },
  defaultSort: '-createdAt',
  access: { read: isAdmin, create: nobody, update: nobody, delete: nobody },
  fields: [
    { name: 'key', label: 'Ключ события', type: 'text', unique: true, required: true },
    {
      name: 'state',
      label: 'Состояние',
      type: 'select',
      required: true,
      defaultValue: 'pending',
      index: true,
      options: [
        { label: 'Ждёт отправки', value: 'pending' },
        { label: 'Отправляется', value: 'sending' },
        { label: 'Отправлено', value: 'sent' },
        { label: 'Ошибка, будет повтор', value: 'failed' },
        { label: 'Не отправлено', value: 'dead' },
      ],
    },
    { name: 'text', label: 'Текст', type: 'textarea', required: true },
    { name: 'buttons', label: 'Кнопки', type: 'json' },
    { name: 'attempts', label: 'Попыток', type: 'number', defaultValue: 0 },
    textField('lastError', 'Последняя ошибка'),
    { name: 'sentAt', label: 'Отправлено', type: 'date' },
    textField('messageId', 'Номер сообщения'),
  ],
}
