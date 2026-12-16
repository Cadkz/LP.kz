import type { GlobalConfig } from 'payload'
import { isAdmin, isEditor } from '../access'

/**
 * Выключатель личного кабинета ученика (владелец, 16.12.2026): пока выключен, для посетителей
 * страниц кабинета нет и ссылки в шапке нет; «Посмотреть как ученик» работает всегда.
 */
export const cabinetSettings: GlobalConfig = {
  slug: 'cabinet-settings',
  label: 'Личный кабинет',
  access: { read: isEditor, update: isAdmin },
  fields: [
    {
      name: 'enabled',
      label: 'Личный кабинет включён',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        description:
          'Выключен — посетители его не видят: страниц нет, ссылки в шапке нет. Включить может администратор.',
      },
    },
    {
      name: 'preview',
      type: 'ui',
      admin: { components: { Field: '/components/CabinetGuide/CabinetGuide#CabinetGuide' } },
    },
  ],
}
