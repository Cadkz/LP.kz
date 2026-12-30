import type { Field, GlobalConfig } from 'payload'
import { isEditor } from '../access'
import { textField, translated } from '../fields'

/** Вопрос и ответ: общий список здесь, свой список — у курса. */
export const faqField = (description: string): Field => ({
  name: 'faq',
  label: 'Вопросы и ответы',
  type: 'array',
  labels: { singular: 'Вопрос', plural: 'Вопросы' },
  admin: { description, initCollapsed: true },
  fields: [
    translated(textField('question', 'Вопрос', true)),
    translated({ name: 'answer', label: 'Ответ', type: 'textarea', required: true }),
  ],
})

/**
 * Общие блоки страницы курса (одни на все курсы): «Как проходит обучение», сертификат, общие
 * вопросы и ответы, текст для WhatsApp. Первые тексты — черновик ассистента (миграция
 * 20261204 «course_page»): на рабочем сайте блоки появятся, когда стоит галочка «Тексты
 * проверены»; тестовая копия показывает их сразу, чтобы было видно.
 */
export const coursePage: GlobalConfig = {
  slug: 'course-page',
  label: 'Страница курса — общие блоки',
  access: { read: () => true, update: isEditor },
  admin: {
    description:
      'Блоки, одинаковые на всех страницах курсов. Свои «Для кого», «Чему научитесь» и вопросы — в карточке курса, вкладка «Для страницы курса».',
  },
  fields: [
    {
      name: 'confirmed',
      label: 'Тексты проверены — показывать на рабочем сайте',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        description:
          'Без галочки блоки этой страницы видны только на тестовой копии. Отзывы и поля курса показываются всегда.',
      },
    },
    {
      name: 'howItWorks',
      label: 'Как проходит обучение',
      type: 'array',
      labels: { singular: 'Пункт', plural: 'Пункты' },
      maxRows: 6,
      admin: { description: '3–4 пункта: заголовок и одно-два предложения.' },
      fields: [
        translated(textField('title', 'Заголовок', true)),
        translated({ name: 'text', label: 'Текст', type: 'textarea', required: true }),
        translated({
          name: 'textOffline',
          label: 'Текст для очной группы',
          type: 'textarea',
          admin: {
            description:
              'Показывается вместо общего, когда на странице выбрана очная группа. Пусто — общий текст.',
          },
        }),
      ],
    },
    {
      type: 'collapsible',
      label: 'Сертификат',
      fields: [
        translated({
          name: 'certificateText',
          label: 'Текст о сертификате',
          type: 'textarea',
          admin: {
            description:
              'Какой документ получает слушатель. Для всех курсов, кроме курсов Autodesk.',
          },
        }),
        translated({
          name: 'certificateTextAutodesk',
          label: 'Текст о сертификате — курсы по программам Autodesk',
          type: 'textarea',
          admin: {
            description:
              'Международный сертификат Autodesk за курс. Не путать с ACP: его дают за отдельный экзамен.',
          },
        }),
        {
          name: 'certificateImage',
          label: 'Образец сертификата',
          type: 'upload',
          relationTo: 'media',
          admin: { description: 'Скан или фото с замазанным ФИО. Пусто — блок без картинки.' },
        },
      ],
    },
    faqField(
      'Общие для всех курсов. Свои вопросы курса показываются выше общих. На вопрос о рассрочке сайт отвечает сам — по цене выбранной группы.',
    ),
    translated({
      name: 'whatsappText',
      label: 'Текст сообщения в WhatsApp',
      type: 'text',
      admin: {
        description:
          'Подставляется в WhatsApp по кнопке на странице курса. {курс} — название, {старт} — ближайшие даты (ставьте в конце: «…, старт {старт}.» — если дат нет, этот кусок уберётся). Пусто — «Здравствуйте! Вопрос по курсу «{курс}», старт {старт}.»',
      },
    }),
  ],
}
