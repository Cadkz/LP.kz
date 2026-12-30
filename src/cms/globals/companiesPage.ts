import type { ArrayField, GlobalConfig } from 'payload'
import { isEditor } from '../access'
import { seoField, textField, translated } from '../fields'
import { faqField } from './coursePage'

/** Список «заголовок и текст»: что получает компания, шаги. */
const rows = (name: string, label: string, description: string): ArrayField => ({
  name,
  label,
  type: 'array',
  labels: { singular: 'Пункт', plural: 'Пункты' },
  maxRows: 6,
  admin: { description, initCollapsed: true },
  fields: [
    translated(textField('title', 'Заголовок', true)),
    translated({ name: 'text', label: 'Текст', type: 'textarea', required: true }),
  ],
})

/**
 * Страница «Компаниям» (аудит 25.12.2026, № 35). Программы, цена места в ближайших группах, документы и
 * форма заявки подставляются сами. Пустые поля — тексты по умолчанию (src/lib/companies.ts).
 */
export const companiesPage: GlobalConfig = {
  slug: 'companies-page',
  label: 'Компаниям',
  access: { read: () => true, update: isEditor },
  admin: {
    description:
      'Страница «Обучение сотрудников» (/companies). Программы, цена места, документы и форма заявки подставляются сами. Пустое поле — текст по умолчанию.',
  },
  fields: [
    translated(textField('title', 'Заголовок (пусто — «Обучение сотрудников»)')),
    translated({
      name: 'lead',
      label: 'Текст под заголовком',
      type: 'textarea',
      admin: { description: 'Одно-два предложения. Пусто — текст по умолчанию.' },
    }),
    {
      type: 'collapsible',
      label: 'Рамка справа от заголовка: лицензии',
      fields: [
        translated(textField('licenceTitle', 'Заголовок')),
        translated({
          name: 'licenceText',
          label: 'Текст',
          type: 'textarea',
          admin: {
            description: 'Всегда уточняйте: лицензия действует только на время обучения.',
          },
        }),
      ],
    },
    rows('benefits', 'Что получает компания', 'Карточки, лучше 6. Пусто — по умолчанию.'),
    rows('steps', 'Как проходит обучение', 'Шаги по порядку. Пусто — по умолчанию.'),
    faqField('Вопросы компаний. Пусто — по умолчанию.'),
    translated({
      name: 'clients',
      label: 'У нас учились — организации',
      type: 'textarea',
      admin: {
        description:
          'По одной на строке, только с согласия организации. Видно здесь, коротко — на главной и «О центре». Пусто — список по умолчанию.',
      },
    }),
    seoField(),
  ],
}
