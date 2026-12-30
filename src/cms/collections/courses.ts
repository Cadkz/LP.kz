import type { CollectionConfig, Field } from 'payload'
import { COVERS } from '../../domain/courseCover.mjs'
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
import { faqField } from '../globals/coursePage'
import { onSite } from '../hooks/onSite'
import { slugDefaults } from '../hooks/slugDefaults'

/** Порядок в списках: меньше — выше. */
const orderField: Field = {
  name: 'order',
  label: 'Порядок',
  type: 'number',
  defaultValue: 100,
  admin: { position: 'sidebar', description: 'Меньше — выше в списке и в фильтре.' },
}

/** Обложка (картинка направления, public/images/covers): выбор из 17 готовых. */
function coverField(description: string): Field {
  return {
    name: 'cover',
    label: 'Обложка',
    type: 'select',
    options: COVERS.map((cover) => ({ label: cover.label, value: cover.value })),
    admin: { position: 'sidebar', description },
  }
}

/** Справочник для фильтра каталога: название, адрес, порядок, ключ переноса. */
function directory(
  slug: 'course-topics' | 'software',
  labels: { singular: string; plural: string },
  slugHint: string,
): CollectionConfig {
  return {
    slug,
    labels,
    access: { read: publishedOrSignedIn, create: isEditor, update: isEditor, delete: isAdmin },
    admin: { useAsTitle: 'title', defaultColumns: ['title', 'order', 'status'] },
    defaultSort: 'order',
    hooks: { beforeValidate: [slugDefaults(slug, slugHint)] },
    fields: [
      translated(textField('title', 'Название', true)),
      { ...activityField('запись'), defaultValue: 'published' },
      {
        ...slugField(),
        required: false,
        admin: { position: 'sidebar', description: 'Латиницей, для фильтра в адресе каталога.' },
      },
      orderField,
      coverField(
        'Картинка направления для курсов, у которых своей обложки нет и по названию она не ' +
          'подобралась. Сначала берётся обложка программы, затем темы.',
      ),
      legacyCollapsed,
    ],
  }
}

/** Темы курсов: «Графика и системы проектирования», «BIM технология», «1С: Предприятие 8»… */
export const courseTopics = directory(
  'course-topics',
  { singular: 'Тема курсов', plural: 'Темы курсов' },
  'tema',
)

/** Программы (ПО), которым учат курсы: AutoCAD, Revit, LIRA-FEM, 1С… */
export const software = directory(
  'software',
  { singular: 'Программа (ПО)', plural: 'Программы (ПО)' },
  'programma',
)

/** Форматы обучения (решение владельца 03.12.2026): очно в центре или онлайн в Zoom с тренером. */
export const FORMAT_OPTIONS = [
  { label: 'Очно в учебном центре', value: 'offline' },
  { label: 'Онлайн с тренером', value: 'online' },
]

/** Уровень курса — метка на карточке каталога (дизайн 04.12.2026). */
export const LEVEL_OPTIONS = [
  { label: 'С нуля', value: 'start' },
  { label: 'Продвинутый', value: 'working' },
]

/**
 * Курс (программа обучения): описание и программа, условия обучения, цена, рассрочка Kaspi.
 * Даты, время и тренер — у запусков (коллекция «Запуски курсов»), их приносит Google-таблица.
 */
export const courses: CollectionConfig = {
  slug: 'courses',
  labels: { singular: 'Курс', plural: 'Курсы' },
  access: { read: publishedOrSignedIn, create: isEditor, update: isEditor, delete: isAdmin },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'price', 'payNow', 'featured', 'status', 'updatedAt'],
    listSearchableFields: ['title', 'aliases'],
    preview: onSite('/courses'),
  },
  hooks: { beforeValidate: [slugDefaults('courses', 'kurs')] },
  fields: [
    translated(textField('title', 'Название', true)),
    translated({
      name: 'shortTitle',
      label: 'Короткое название',
      type: 'text',
      admin: {
        description:
          'Одно на весь сайт: каталог, расписание, корзина, страница курса. Например «AutoCAD. Основы ' +
          'работы». Пусто — возьмём название без «Онлайн курс», кавычек и слова Autodesk перед программой.',
      },
    }),
    activityField('курс'),
    {
      ...slugField(),
      required: false,
      admin: {
        position: 'sidebar',
        description: 'Адрес страницы: l-p.kz/courses/<адрес>. Пусто — сделаем из названия.',
      },
    },
    {
      name: 'featured',
      label: 'Популярный курс',
      type: 'checkbox',
      defaultValue: false,
      admin: { position: 'sidebar', description: 'Показывать на главной в «Популярных курсах».' },
    },
    {
      name: 'payNow',
      label: 'Можно оплатить сразу',
      type: 'checkbox',
      defaultValue: true,
      admin: {
        position: 'sidebar',
        description:
          'Обычно стоит у всех курсов: курс с открытой записью оплачивают на сайте сразу — целиком или бронью. Снимите, только если места нужно сначала проверить: тогда в корзине «Оплата после звонка менеджера», менеджер пришлёт счёт или ссылку.',
      },
    },
    {
      name: 'level',
      label: 'Уровень',
      type: 'select',
      options: LEVEL_OPTIONS,
      admin: {
        position: 'sidebar',
        description: 'Метка на карточке курса в каталоге. Пусто — метки нет.',
      },
    },
    coverField(
      'Картинка в каталоге и в начале страницы курса. Пусто — подберём сами: по словам в ' +
        'названии (ОВ и ВК, ЭОМ, Tekla, 1С…), затем по программе, затем по теме.',
    ),
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Описание',
          fields: [
            translated({
              name: 'summary',
              label: 'Коротко для карточки',
              type: 'textarea',
              admin: { description: 'Одно-два предложения: видны в каталоге и на главной.' },
            }),
            {
              ...bodyField('Описание и программа курса: вступление, затем модули «### 1. …».'),
              name: 'description',
              label: 'Описание и программа',
            } as Field,
            translated({
              name: 'about',
              label: 'Подробнее о курсе',
              type: 'textarea',
              maxLength: 5000,
              admin: {
                rows: 10,
                description:
                  'Коротко и на «вы»: как проходит курс, что нужно знать заранее, что дадим для работы. Строки вида «Что нужно заранее: …» станут табличкой. Пусто — на странице текст из «Описания» до программы.',
              },
            }),
          ],
        },
        {
          label: 'Для страницы курса',
          description:
            'Блоки страницы курса. Пустое поле — блока нет. Общие «Как проходит обучение», сертификат и вопросы — в «Страница курса — общие блоки».',
          fields: [
            translated({
              name: 'outcome',
              label: 'Результат одной строкой',
              type: 'textarea',
              admin: {
                rows: 2,
                description:
                  'Что слушатель сможет после курса: «За 5 дней соберёте модель здания и выпустите чертежи». Под заголовком курса.',
              },
            }),
            translated({
              name: 'difference',
              label: 'Чем отличается',
              type: 'textarea',
              maxLength: 160,
              admin: {
                rows: 2,
                description:
                  'Для похожих курсов: чем этот отличается от соседних — одной строкой и только по программе. Например «С нуля: от стен до листов, есть визуализация». Видно в каталоге, поиске и «Похожих курсах». Пусто — строки нет.',
              },
            }),
            {
              name: 'audience',
              label: 'Для кого',
              type: 'array',
              labels: { singular: 'Карточка', plural: 'Карточки' },
              maxRows: 3,
              admin: { description: '2–3 карточки: кто вы и что даст курс.' },
              fields: [
                translated(
                  textField('title', 'Кто (например, «Архитектор, начинающий в Revit»)', true),
                ),
                translated({ name: 'text', label: 'Что даст курс', type: 'textarea' }),
              ],
            },
            {
              name: 'skills',
              label: 'Чему научитесь',
              type: 'array',
              labels: { singular: 'Пункт', plural: 'Пункты' },
              maxRows: 8,
              admin: { description: '4–6 пунктов с глагола: «моделировать стены и перекрытия».' },
              fields: [translated(textField('text', 'Пункт', true))],
            },
            faqField('Свои вопросы этого курса. Показываются перед общими.'),
          ],
        },
        {
          label: 'Условия обучения',
          fields: [
            {
              name: 'formats',
              label: 'Формат',
              type: 'select',
              hasMany: true,
              options: FORMAT_OPTIONS,
              admin: {
                description: 'Как проходит обучение. У групп свой формат из таблицы — он главнее.',
              },
            },
            translated(textField('duration', 'Длительность (например, 20 ак. часов)')),
            translated({
              name: 'leader',
              label: 'Кто ведёт, если карточки тренера нет',
              type: 'text',
              admin: {
                description:
                  '«Имя Фамилия» — на сайте будет «Тренер: Имя Фамилия» без ссылки. Или фраза целиком: «Ведёт разработчик MagiCAD». Есть карточка в «Тренерах» — выберите курс там, а здесь оставьте пусто.',
              },
            }),
            {
              name: 'price',
              label: 'Цена за слушателя, ₸',
              type: 'number',
              min: 0,
              admin: {
                components: { Cell: '/components/AdminMoney/AdminMoney#MoneyCell' },
                description:
                  'Обновляется сама из таблицы «Расписание курсов» (цена ближайшей группы). ' +
                  'У каждой группы своя цена — на сайте показывается она.',
              },
            },
            {
              name: 'installment',
              label: 'Рассрочка Kaspi',
              type: 'group',
              admin: {
                description:
                  'Общие правила (от какой цены, срок, наценка) — «Оплата» → «Рассрочка и бронь». Здесь — только исключения для этого курса.',
              },
              fields: [
                {
                  name: 'off',
                  label: 'Без рассрочки у этого курса',
                  type: 'checkbox',
                  defaultValue: false,
                },
                {
                  name: 'months',
                  label: 'Свой срок, месяцев (акция)',
                  type: 'number',
                  min: 2,
                  max: 60,
                  admin: {
                    condition: (_, sibling) => !sibling?.off,
                    description: 'Пусто — срок из общих настроек.',
                  },
                },
              ],
            },
          ],
        },
        {
          label: 'Темы и программы',
          fields: [
            {
              name: 'topics',
              label: 'Темы',
              type: 'relationship',
              relationTo: 'course-topics',
              hasMany: true,
            },
            {
              name: 'software',
              label: 'Программы (ПО)',
              type: 'relationship',
              relationTo: 'software',
              hasMany: true,
            },
            {
              name: 'aliases',
              label: 'Другие названия (как в таблице расписания)',
              type: 'textarea',
              admin: {
                description:
                  'Через запятую или с новой строки. Строка таблицы с таким названием станет ' +
                  'группой этого курса, даже если в ней нет ссылки на программу.',
              },
            },
          ],
        },
        { label: 'Поисковики', fields: [seoField(), legacyCollapsed] },
      ],
    },
  ],
}
