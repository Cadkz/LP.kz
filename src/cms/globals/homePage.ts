import type { GlobalConfig } from 'payload'
import { isEditor } from '../access'
import { textField, translated } from '../fields'

/**
 * Главная страница — блоки под первым экраном (дизайн-аудит 07.12.2026): «Обучение сотрудников»
 * (тексты), какие тренеры и отзывы показывать. «Направления обучения» берутся из «Тем курсов»
 * сами (порядок и обложка — там). Пустые поля — текст и выбор по умолчанию (src/lib/homePage.ts).
 */
export const homePage: GlobalConfig = {
  slug: 'home-page',
  label: 'Главная страница',
  access: { read: () => true, update: isEditor },
  admin: {
    description:
      'Блоки главной под первым экраном. Направления обучения — это «Темы курсов» (порядок, обложка, активность — там).',
  },
  fields: [
    {
      type: 'collapsible',
      label: 'Обучение сотрудников',
      fields: [
        translated(textField('corporateTitle', 'Заголовок (пусто — «Обучение сотрудников»)')),
        translated({
          name: 'corporateText',
          label: 'Текст',
          type: 'textarea',
          admin: { description: 'Одно-два предложения. Пусто — текст по умолчанию.' },
        }),
        {
          name: 'corporatePoints',
          label: 'Пункты',
          type: 'array',
          labels: { singular: 'Пункт', plural: 'Пункты' },
          maxRows: 6,
          admin: { description: 'Коротко, по строке. Пусто — четыре пункта по умолчанию.' },
          fields: [translated(textField('text', 'Текст', true))],
        },
      ],
    },
    {
      name: 'trainers',
      label: 'Тренеры на главной',
      type: 'relationship',
      relationTo: 'trainers',
      hasMany: true,
      maxRows: 8,
      admin: {
        description: 'В этом порядке, лучше 4 или 8. Пусто — первые четыре тренера с фото.',
      },
    },
    {
      name: 'reviews',
      label: 'Отзывы на главной',
      type: 'relationship',
      relationTo: 'reviews',
      hasMany: true,
      maxRows: 6,
      admin: { description: 'В этом порядке, лучше 3 или 6. Пусто — три последних отзыва.' },
    },
  ],
}
