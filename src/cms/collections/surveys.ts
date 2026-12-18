import type { CollectionConfig, Field } from 'payload'
import {
  SURVEY_CHOICES,
  SURVEY_PUBLISH_LABEL,
  SURVEY_RATINGS,
  SURVEY_TEXTS,
  SURVEY_VIDEO_LABEL,
} from '../../domain/survey.mjs'
import { isAdmin, isEditor } from '../access'

const shown = (field: Field): Field =>
  ({ ...field, admin: { ...('admin' in field ? field.admin : {}), readOnly: true } }) as Field

const line = (name: string, label: string): Field => shown({ name, label, type: 'text' })
const area = (name: string, label: string): Field =>
  shown({ name, label, type: 'textarea', admin: { rows: 3 } })

/**
 * Анкеты слушателей (18.12.2026): ученик заполняет в кабинете после курса вместо Яндекс Формы.
 * По ним выписывают сертификат (ФИО попадает ученику группы в «ФИО для сертификата»), здесь же
 * оценки и отзыв. Одна анкета на ученика группы. Ответы не правим — только читаем.
 */
export const courseSurveys: CollectionConfig = {
  slug: 'course-surveys',
  labels: { singular: 'Анкета слушателя', plural: 'Анкеты слушателей' },
  access: { read: isEditor, create: () => false, update: isEditor, delete: isAdmin },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'courseTitle', 'rateTrainer', 'publishOk', 'createdAt'],
    listSearchableFields: ['name', 'email', 'company', 'courseTitle'],
    description:
      'Ученики заполняют анкету в личном кабинете после курса. ФИО из анкеты — для сертификата.',
  },
  defaultSort: '-createdAt',
  fields: [
    {
      type: 'row',
      fields: [
        shown({
          name: 'member',
          label: 'Ученик в группе',
          type: 'relationship',
          relationTo: 'group-members',
          required: true,
          unique: true,
          index: true,
        }),
        shown({ name: 'group', label: 'Группа', type: 'relationship', relationTo: 'study-groups' }),
      ],
    },
    line('courseTitle', 'Курс'),
    {
      type: 'collapsible',
      label: 'Данные для сертификата',
      fields: [
        line('name', 'ФИО (полностью)'),
        {
          type: 'row',
          fields: [line('company', 'Компания'), line('position', 'Должность')],
        },
        line('companyAddress', 'Адрес компании'),
        { type: 'row', fields: [line('phone', 'Телефон'), line('email', 'Почта')] },
      ],
    },
    {
      type: 'collapsible',
      label: 'Оценки',
      fields: [
        {
          type: 'row',
          fields: Object.entries(SURVEY_RATINGS).map(([name, label]) =>
            shown({ name, label, type: 'number', min: 1, max: 5 }),
          ),
        },
        ...Object.entries(SURVEY_CHOICES).flatMap(([name, choice]) => [
          line(name, choice.title),
          ...('other' in choice ? [line(choice.other, `${choice.title}: другое`)] : []),
        ]),
      ],
    },
    {
      type: 'collapsible',
      label: 'Ответы своими словами',
      fields: Object.entries(SURVEY_TEXTS).map(([name, label]) => area(name, label)),
    },
    {
      type: 'collapsible',
      label: 'Отзыв',
      fields: [
        area('review', 'Отзыв о курсе'),
        {
          type: 'row',
          fields: [
            shown({ name: 'publishOk', label: SURVEY_PUBLISH_LABEL, type: 'checkbox' }),
            shown({ name: 'videoOk', label: SURVEY_VIDEO_LABEL, type: 'checkbox' }),
          ],
        },
        line('socials', 'Отметить в публикации (соцсети)'),
        shown({
          name: 'reviewDraft',
          label: 'Черновик отзыва на сайте',
          type: 'relationship',
          relationTo: 'reviews',
          admin: {
            description:
              'Создан сам, если ученик разрешил публикацию. Включите «Активность» у отзыва — он появится на сайте.',
          },
        }),
      ],
    },
  ],
}
