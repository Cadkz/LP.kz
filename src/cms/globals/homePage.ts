import type { GlobalConfig } from 'payload'
import { isEditor } from '../access'
import { textField, translated } from '../fields'

/**
 * Главная страница: заголовок и текст первого экрана, блоки под ним (дизайн-аудит 07.12.2026): «Обучение сотрудников»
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
      label: 'Первый экран',
      fields: [
        translated(textField('heroTitle', 'Заголовок (пусто — текст по умолчанию)')),
        translated({
          name: 'heroLead',
          label: 'Текст под заголовком',
          type: 'textarea',
          admin: { description: 'Одно-два предложения. Пусто — текст по умолчанию.' },
        }),
      ],
    },
    {
      name: 'stats',
      label: 'Цифры центра',
      type: 'array',
      labels: { singular: 'Цифра', plural: 'Цифры' },
      maxRows: 4,
      admin: {
        description:
          'Тёмная полоса крупных цифр под первым экраном, лучше 4. Пусто — «20 лет» (считается от 2006 года), ' +
          '«6 000+ выпускников», «100+ курсов», число тренеров на сайте.',
      },
      fields: [
        {
          type: 'row',
          fields: [
            textField('value', 'Число (например, «6 000+»)', true),
            translated(textField('label', 'Подпись (например, «выпускников»)', true)),
          ],
        },
      ],
    },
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
      maxRows: 12,
      admin: {
        description:
          'Лентой со стрелками, в этом порядке. Пусто — до 10 тренеров с фото: чья группа раньше, тот первый.',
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
