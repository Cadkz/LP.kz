import type { CollectionConfig } from 'payload'
import { adminOrSelf, isAdmin } from '../access'

export const users: CollectionConfig = {
  slug: 'users',
  labels: { singular: 'Пользователь', plural: 'Пользователи' },
  auth: {
    // Вход живёт 2 часа: закрыл админку и ушёл — снова пароль (на cad.kz 10 минут с продлением,
    // продление переносится вместе с остальной админкой).
    tokenExpiration: 7200,
  },
  admin: {
    useAsTitle: 'email',
    defaultColumns: ['email', 'name', 'role'],
    description:
      'Новому человеку администратор создаёт учётную запись с временным паролем; ' +
      'пароль человек потом меняет сам в своей карточке.',
  },
  access: { read: adminOrSelf, create: isAdmin, update: adminOrSelf, delete: isAdmin },
  fields: [
    { name: 'name', label: 'Имя', type: 'text', maxLength: 120 },
    {
      name: 'role',
      label: 'Роль',
      type: 'select',
      defaultValue: 'editor',
      required: true,
      options: [
        { label: 'Администратор', value: 'admin' },
        { label: 'Редактор', value: 'editor' },
      ],
      admin: {
        description:
          'Редактор правит новости, страницы, картинки, контакты; не удаляет записи. ' +
          'Администратор вдобавок удаляет записи и заводит пользователей.',
      },
      access: {
        create: ({ req }) => req.user?.role === 'admin',
        update: ({ req }) => req.user?.role === 'admin',
      },
    },
  ],
}
