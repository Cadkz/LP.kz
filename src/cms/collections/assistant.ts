import type { CollectionConfig } from 'payload'
import { conversationTopic } from '@/domain/conversationTopic.mjs'
import { isAdmin, isEditor } from '../access'

const nobody = () => false

/**
 * Диалоги Лайни (журнал разговоров ИИ-консультанта, как «Диалоги Кадди» на cad.kz): сверху
 * переписка чатом с «Поправить» под ответами (ConversationView), служебные поля свёрнуты ниже.
 * Пишет только сервер (src/lib/assistant/conversation.ts): ключ — UUID разговора из браузера.
 */
export const conversations: CollectionConfig = {
  slug: 'conversations',
  labels: { singular: 'Диалог Лайни', plural: 'Диалоги Лайни' },
  access: { read: isEditor, create: nobody, update: nobody, delete: isAdmin },
  admin: {
    // Тема и число вопросов видны сразу в списке, поиск — по теме.
    defaultColumns: ['createdAt', 'topic', 'questions', 'state'],
    listSearchableFields: ['topic'],
  },
  defaultSort: '-createdAt',
  hooks: {
    beforeChange: [
      ({ data }) => {
        if (!data.snapshot) return data
        const { topic, questions } = conversationTopic(data.snapshot)
        return { ...data, topic, questions }
      },
    ],
  },
  fields: [
    { name: 'topic', label: 'Тема', type: 'text', index: true, admin: { readOnly: true } },
    { name: 'questions', label: 'Вопросов', type: 'number', admin: { readOnly: true } },
    {
      name: 'chatView',
      type: 'ui',
      admin: {
        components: { Field: '/components/ConversationView/ConversationView#ConversationView' },
      },
    },
    {
      type: 'collapsible',
      label: 'Снимок (код)',
      admin: { initCollapsed: true },
      fields: [
        {
          name: 'idempotencyKey',
          label: 'Ключ разговора',
          type: 'text',
          unique: true,
          required: true,
        },
        { name: 'snapshot', label: 'Снимок', type: 'json', required: true },
        {
          name: 'state',
          label: 'Состояние',
          type: 'text',
          required: true,
          admin: {
            components: {
              Cell: '/components/ConversationState/ConversationState#ConversationStateCell',
            },
          },
        },
      ],
    },
  ],
}

/**
 * База знаний Лайни: факты о центре и порядке работы, которых нет в карточках курсов (учебные
 * версии программ, ноутбук на очном курсе, записи уроков, парковка…). Общие записи («Все») идут
 * в каждый ответ, остальные включённые отбираются по вопросу клиента. Даты и цены Лайни отсюда
 * не называет — только из расписания и страницы курса.
 */
export const assistantKnowledge: CollectionConfig = {
  slug: 'assistant-knowledge',
  labels: { singular: 'Запись базы знаний Лайни', plural: 'База знаний Лайни' },
  admin: {
    useAsTitle: 'text',
    defaultColumns: ['text', 'product', 'active'],
    description:
      'Факты для Лайни: о центре, обучении, оплате, сертификатах. Даты групп и цены отсюда Лайни ' +
      'не называет — они только из расписания и страниц курсов. Описания курсов Лайни читает сама.',
  },
  access: { read: isEditor, create: isEditor, update: isEditor, delete: isAdmin },
  defaultSort: 'position',
  fields: [
    {
      name: 'text',
      label: 'Факт или ответ',
      type: 'textarea',
      required: true,
      maxLength: 2000,
    },
    {
      name: 'product',
      label: 'Тема',
      type: 'text',
      defaultValue: 'Все',
      admin: {
        description: 'Revit, Оплата, Сертификат… «Все» — общее правило для каждого ответа.',
      },
    },
    {
      name: 'active',
      label: 'Лайни использует',
      type: 'checkbox',
      defaultValue: true,
      admin: { position: 'sidebar' },
    },
    {
      name: 'position',
      label: 'Порядок',
      type: 'number',
      defaultValue: 0,
      admin: { position: 'sidebar' },
    },
  ],
}
