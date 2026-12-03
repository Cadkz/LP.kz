import type { CollectionConfig } from 'payload'

const nobody = () => false

/**
 * Служебные записи сайта (как на cad.kz): когда и что прочитано из таблицы «Расписание курсов»,
 * итог переноса со старого сайта. Скрыто из меню, читает и пишет только сервер.
 */
export const integrations: CollectionConfig = {
  slug: 'integrations',
  labels: { singular: 'Служебная запись', plural: 'Служебные записи' },
  admin: { hidden: true },
  access: { read: nobody, create: nobody, update: nobody, delete: nobody },
  fields: [
    { name: 'key', type: 'text', unique: true, required: true },
    { name: 'state', type: 'json', required: true },
  ],
}
