import type { CollectionConfig } from 'payload'
import { isSafeTarget, legacyKeyOf } from '@/domain/legacyRoutes.mjs'
import { isAdmin, isEditor } from '../access'

/**
 * Перенаправления, заведённые вручную (как на cad.kz): старый адрес → страница нового сайта.
 * Важнее автоматических правил (src/lib/legacy.ts). Старый адрес хранится в одном написании
 * (src/domain/legacyRoutes.mjs), поэтому неважно, вписан он с доменом, слешем или без.
 */
export const redirects: CollectionConfig = {
  slug: 'redirects',
  labels: { singular: 'Перенаправление', plural: 'Перенаправления' },
  access: { read: isEditor, create: isEditor, update: isEditor, delete: isAdmin },
  admin: {
    useAsTitle: 'from',
    defaultColumns: ['from', 'to', 'updatedAt'],
    description:
      'Обычно не нужно: старые адреса l-p.kz ведут на новые страницы сами (проверка — «Настройки и связи» → ' +
      '«Старые адреса»). Здесь — если старый адрес должен вести на другую страницу.',
  },
  hooks: {
    beforeValidate: [
      ({ data }) => {
        if (!data) return data
        const from = typeof data.from === 'string' ? legacyKeyOf(data.from) : data.from
        const to = typeof data.to === 'string' ? data.to.trim() : data.to
        return { ...data, from, to }
      },
    ],
  },
  fields: [
    {
      name: 'from',
      label: 'Старый адрес',
      type: 'text',
      unique: true,
      required: true,
      index: true,
      admin: {
        description:
          'Как был на старом сайте, например https://l-p.kz/courses/detail.php?ID=480 — домен можно не писать.',
      },
    },
    {
      name: 'to',
      label: 'Новый адрес',
      type: 'text',
      required: true,
      admin: {
        description: 'Страница этого сайта, например /courses/revit-bazovyy или /schedule.',
      },
      validate: (value: string | null | undefined) =>
        isSafeTarget(value ?? '') ||
        'Адрес страницы этого сайта, начиная со слеша (/courses/…), или полный адрес https://…',
    },
  ],
}
