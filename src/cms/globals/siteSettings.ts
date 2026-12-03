import type { Field, GlobalConfig } from 'payload'
import { everyone, isEditor } from '../access'
import { seoField, textField, translateTexts } from '../fields'

/** Номера, ссылки и почта одинаковы на всех языках; подписи, адрес и тексты — с переводом. */
const SETTINGS_SHARED = new Set(['tel', 'whatsapp', 'telegram', 'email', 'mapUrl', 'url'])

/** Контакты и тексты шапки и подвала. Меняются в админке, а не в коде. */
export const siteSettings: GlobalConfig = {
  slug: 'site-settings',
  label: 'Контакты и подвал',
  access: { read: everyone, update: isEditor },
  fields: translateTexts(
    [
      {
        name: 'phones',
        label: 'Телефоны',
        type: 'array',
        labels: { singular: 'Телефон', plural: 'Телефоны' },
        maxRows: 3,
        admin: { description: 'Первый показывается в шапке, все — в подвале.' },
        fields: [
          textField('label', 'Как показывать (например, 8 (7172) 57-11-00)', true),
          textField('tel', 'Номер для звонка (например, +77172571100)', true),
        ],
      },
      textField('whatsapp', 'Номер WhatsApp (только цифры, с кодом страны)'),
      textField('telegram', 'Ссылка на Telegram'),
      textField('email', 'Электронная почта'),
      {
        name: 'address',
        label: 'Адрес учебного центра',
        type: 'textarea',
      },
      textField('hours', 'Часы работы (например, Пн–Пт 9:00–18:00)'),
      textField('mapUrl', 'Ссылка на адрес в 2ГИС или на картах'),
      {
        name: 'socials',
        label: 'Соцсети',
        type: 'array',
        labels: { singular: 'Соцсеть', plural: 'Соцсети' },
        fields: [
          {
            name: 'network',
            label: 'Соцсеть',
            type: 'select',
            required: true,
            options: [
              { label: 'Instagram', value: 'instagram' },
              { label: 'Facebook', value: 'facebook' },
              { label: 'YouTube', value: 'youtube' },
              { label: 'VK', value: 'vk' },
              { label: 'LinkedIn', value: 'linkedin' },
            ],
          },
          textField('url', 'Ссылка', true),
        ],
      },
      {
        name: 'footerText',
        label: 'Текст в подвале',
        type: 'textarea',
        admin: { description: 'Одно-два предложения о центре под логотипом.' },
      },
      {
        ...seoField(),
        name: 'homeSeo',
        label: 'Главная страница — для поисковиков',
        admin: {
          description:
            'Как главная выглядит в Google и Яндексе. Пусто — «Лайн-Практик — курсы AutoCAD, Revit, ' +
            'ЛИРА, SCAD в Астане» и описание учебного центра. Title до 60 знаков, description до 160.',
        },
      } as Field,
    ],
    SETTINGS_SHARED,
  ),
}
