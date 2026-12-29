import type { CollectionConfig } from 'payload'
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

const BODY_HINT = 'Разделы (H2) попадают в оглавление — не больше пяти.'

/** Новости и акции учебного центра. Вкладки «Анонс», «Текст», «SEO», справа — активность и даты. */
export const publications: CollectionConfig = {
  slug: 'publications',
  labels: { singular: 'Новость', plural: 'Новости и акции' },
  access: { read: publishedOrSignedIn, create: isEditor, update: isEditor, delete: isAdmin },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'kind', 'publishedAt', 'status'],
    preview: onSite('/news'),
  },
  hooks: { beforeValidate: [slugDefaults('publications', 'novost')] },
  fields: [
    translated(textField('title', 'Название', true)),
    activityField('новость'),
    {
      name: 'kind',
      label: 'Тип',
      type: 'select',
      required: true,
      defaultValue: 'news',
      options: [
        { label: 'Новость', value: 'news' },
        { label: 'Акция', value: 'promotion' },
        { label: 'Статья', value: 'article' },
      ],
      admin: { position: 'sidebar' },
    },
    {
      name: 'publishedAt',
      label: 'Показывать с',
      type: 'date',
      defaultValue: () => new Date().toISOString(),
      admin: {
        position: 'sidebar',
        date: {
          pickerAppearance: 'dayAndTime',
          displayFormat: 'dd.MM.yyyy HH:mm',
          timeFormat: 'HH:mm',
          timeIntervals: 30,
        },
        description: 'С этого момента новость на сайте. Будущая дата — появится сама.',
      },
    },
    {
      // Главнее дат в тексте (src/domain/newsDates.mjs): аудит 28.12.2026, № 31.
      name: 'homeUntil',
      label: 'Показывать на главной по',
      type: 'date',
      admin: {
        position: 'sidebar',
        date: { pickerAppearance: 'dayOnly', displayFormat: 'dd.MM.yyyy' },
        description:
          'Обычно не нужно. Пусто — сайт смотрит на даты в тексте: прошёл первый названный старт — новость уходит с главной. В разделе «Новости» она остаётся.',
      },
    },
    {
      ...slugField(),
      required: false,
      admin: {
        position: 'sidebar',
        description: 'Латиницей. Пусто — сделаем из названия.',
      },
    },
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Анонс',
          fields: [
            translated({
              name: 'excerpt',
              label: 'Анонс для карточки',
              type: 'textarea',
              admin: { description: 'Одно-два предложения: видны в карточке в списке новостей.' },
            }),
            {
              name: 'cover',
              label: 'Обложка',
              type: 'upload',
              relationTo: 'media',
              admin: { description: 'Лучше 16 : 9 (например 1920 × 1080), без мелкого текста.' },
            },
            {
              name: 'coverUrl',
              label: 'Обложка со старого сайта',
              type: 'text',
              admin: {
                readOnly: true,
                description: 'Показывается, пока не загружена своя обложка.',
              },
            },
          ],
        },
        { label: 'Текст', fields: [bodyField(BODY_HINT)] },
        { label: 'Поисковики', fields: [seoField(), legacyCollapsed] },
      ],
    },
  ],
}

/** Простые текстовые страницы: «О центре», «Оферта», «Реквизиты». Адрес задаёт код. */
export const pages: CollectionConfig = {
  slug: 'pages',
  labels: { singular: 'Страница', plural: 'Страницы сайта' },
  access: { read: publishedOrSignedIn, create: isEditor, update: isEditor, delete: isAdmin },
  admin: { useAsTitle: 'title', defaultColumns: ['title', 'slug', 'status', 'updatedAt'] },
  hooks: { beforeValidate: [slugDefaults('pages', 'stranitsa')] },
  fields: [
    translated(textField('title', 'Название', true)),
    activityField('страница'),
    {
      ...slugField('Код страницы'),
      required: false,
      admin: {
        position: 'sidebar',
        description: 'Адрес страницы: l-p.kz/about/<код>. Менять не нужно — страница пропадёт.',
      },
    },
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Текст',
          fields: [
            translated({
              name: 'lead',
              label: 'Вводный абзац',
              type: 'textarea',
              admin: { description: 'Крупный абзац под заголовком. Можно не заполнять.' },
            }),
            bodyField(BODY_HINT),
          ],
        },
        { label: 'Поисковики', fields: [seoField(), legacyCollapsed] },
      ],
    },
  ],
}
