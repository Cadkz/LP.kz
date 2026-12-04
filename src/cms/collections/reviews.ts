import type { CollectionConfig } from 'payload'
import { isAdmin, isEditor, publishedOrSignedIn } from '../access'
import { activityField, legacyCollapsed, textField } from '../fields'

/**
 * Отзывы слушателей: кто (ФИО, должность, организация), о каком курсе, текст. На странице курса —
 * отзывы этого курса. Перенесены со старого l-p.kz (шаг «Отзывы» переноса); новые — вручную.
 * Отзывы не придумываем и не правим по смыслу: только опечатки.
 */
export const reviews: CollectionConfig = {
  slug: 'reviews',
  labels: { singular: 'Отзыв', plural: 'Отзывы' },
  access: { read: publishedOrSignedIn, create: isEditor, update: isEditor, delete: isAdmin },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'company', 'course', 'status', 'received'],
    listSearchableFields: ['name', 'company', 'text'],
  },
  defaultSort: '-received',
  fields: [
    textField('name', 'Фамилия и инициалы', true),
    { ...activityField('отзыв'), defaultValue: 'published' },
    textField('position', 'Должность'),
    textField('company', 'Организация'),
    {
      name: 'course',
      label: 'Курс',
      type: 'relationship',
      relationTo: 'courses',
      admin: { description: 'Отзыв покажется на странице этого курса.' },
    },
    {
      name: 'text',
      label: 'Текст отзыва',
      type: 'textarea',
      required: true,
      admin: { rows: 6 },
    },
    {
      name: 'received',
      label: 'Порядок (новее — выше)',
      type: 'number',
      admin: {
        position: 'sidebar',
        description:
          'У перенесённых — номер отзыва на старом сайте. Больше число — выше на странице курса.',
      },
    },
    legacyCollapsed,
  ],
}
