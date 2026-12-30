import type { CollectionConfig, Field } from 'payload'
import { isAdmin, isEditor, publishedOrSignedIn } from '../access'
import {
  activityField,
  bodyField,
  legacyCollapsed,
  seoField,
  slugField,
  textField,
  translated,
} from '../fields'
import { onSite } from '../hooks/onSite'
import { slugDefaults } from '../hooks/slugDefaults'

/** Тренеры (эксперты): фото, резюме, курсы. Запуск из таблицы узнаёт тренера по имени. */
export const trainers: CollectionConfig = {
  slug: 'trainers',
  labels: { singular: 'Тренер', plural: 'Тренеры' },
  access: { read: publishedOrSignedIn, create: isEditor, update: isEditor, delete: isAdmin },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'position', 'status', 'updatedAt'],
    preview: onSite('/trainers'),
  },
  defaultSort: 'title',
  hooks: { beforeValidate: [slugDefaults('trainers', 'trener')] },
  fields: [
    textField('title', 'Фамилия, имя, отчество', true),
    activityField('карточка тренера'),
    {
      ...slugField(),
      required: false,
      admin: {
        position: 'sidebar',
        description: 'Адрес резюме: l-p.kz/trainers/<адрес>. Пусто — сделаем из имени.',
      },
    },
    {
      name: 'photo',
      label: 'Фото',
      type: 'upload',
      relationTo: 'media',
      admin: { position: 'sidebar', description: 'Портрет 3 : 4, лицо по центру.' },
    },
    {
      name: 'photoZoom',
      label: 'Кадр фото',
      type: 'select',
      options: [
        { label: 'Чуть ближе', value: 'near' },
        { label: 'Ближе', value: 'close' },
        { label: 'Крупно', value: 'face' },
      ],
      admin: {
        position: 'sidebar',
        description:
          'Если на снимке человек далеко, приблизить лицо — чтобы в карточках все лица были одного ' +
          'размера. Пусто — снимок как есть. На странице тренера фото не меняется.',
      },
    },
    {
      name: 'photoUrl',
      label: 'Фото со старого сайта',
      type: 'text',
      admin: {
        position: 'sidebar',
        readOnly: true,
        description: 'Показывается, пока не загружено своё фото.',
      },
    },
    translated(textField('position', 'Должность (например, «Инструктор курсов»)')),
    translated({
      name: 'experience',
      label: 'Опыт — коротко для карточки',
      type: 'text',
      admin: {
        description:
          'Одна строка под именем, например «Стаж в проектировании 15 лет». Что ведёт, сайт допишет сам по курсам.',
      },
    }),
    translated({
      name: 'qualification',
      label: 'Квалификация',
      type: 'textarea',
      admin: { description: 'Коротко: сертификаты и статус — видно в карточке тренера.' },
    }),
    {
      ...bodyField('Образование, опыт, достижения. Разделы — заголовками «## ».'),
      name: 'resume',
      label: 'Резюме',
    } as Field,
    {
      name: 'courses',
      label: 'Курсы',
      type: 'relationship',
      relationTo: 'courses',
      hasMany: true,
      admin: { description: 'Курсы, которые ведёт тренер. Видны в резюме и на странице курса.' },
    },
    {
      name: 'sheetNames',
      label: 'Как записан в таблице расписания',
      type: 'textarea',
      admin: {
        description:
          'Если в таблице имя записано иначе (например, без отчества и с опечаткой) — ' +
          'впишите так, как в таблице. Обычно не нужно: фамилия и имя узнаются сами.',
      },
    },
    seoField(),
    legacyCollapsed,
  ],
}
