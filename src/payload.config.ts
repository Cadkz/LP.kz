import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { postgresAdapter } from '@payloadcms/db-postgres'
import { s3Storage } from '@payloadcms/storage-s3'
import { vercelBlobStorage } from '@payloadcms/storage-vercel-blob'
import { ru } from '@payloadcms/translations/languages/ru'
import { buildConfig, type CollectionConfig } from 'payload'
import { assistantKnowledge, conversations } from './cms/collections/assistant'
import {
  certificates,
  groupMembers,
  studentCodes,
  studentPasswordFails,
  studentSessions,
  studyGroups,
} from './cms/collections/cabinet'
import { clientNotices } from './cms/collections/clientNotices'
import { pages, publications } from './cms/collections/content'
import { courseStats } from './cms/collections/courseStats'
import { courses, courseTopics, software } from './cms/collections/courses'
import { integrations } from './cms/collections/integrations'
import { launches } from './cms/collections/launches'
import { media } from './cms/collections/media'
import { orderPayments } from './cms/collections/orderPayments'
import { orders } from './cms/collections/orders'
import { payments } from './cms/collections/payments'
import { redirects } from './cms/collections/redirects'
import { courseRequests, courseSubscriptions, crmDeliveries } from './cms/collections/requests'
import { reviews } from './cms/collections/reviews'
import { cartDrafts, promoCodes } from './cms/collections/sales'
import { students } from './cms/collections/students'
import { courseSurveys } from './cms/collections/surveys'
import { telegramMessages } from './cms/collections/telegram'
import { trainers } from './cms/collections/trainers'
import { users } from './cms/collections/users'
import { cabinetSettings } from './cms/globals/cabinetSettings'
import { companiesPage } from './cms/globals/companiesPage'
import { coursePage } from './cms/globals/coursePage'
import { homePage } from './cms/globals/homePage'
import { invoiceSettings } from './cms/globals/invoiceSettings'
import { paymentSettings } from './cms/globals/paymentSettings'
import { salesSettings } from './cms/globals/salesSettings'
import { siteSettings } from './cms/globals/siteSettings'

const dirname = path.dirname(fileURLToPath(import.meta.url))

// Схема БД. Локально Payload сам подгоняет таблицы (push). На хостинге таблицы меняют только
// миграции из src/migrations: NODE_ENV=production или DB_SCHEMA_MODE=migrate отключают push.
const pushSchema = process.env.NODE_ENV !== 'production' && process.env.DB_SCHEMA_MODE !== 'migrate'

// Картинки CMS: MEDIA_STORAGE=s3 — хранилище S3 (Object storage Neon, решение 03.12.2026: у Vercel
// Blob исчерпан лимит аккаунта), blob — Vercel Blob (нужен BLOB_READ_WRITE_TOKEN), иначе —
// локальная папка media. Файлы отдаёт сам сайт по /api/media/file/<имя> (права Payload).
const useBlob = process.env.MEDIA_STORAGE === 'blob'
const useS3 = process.env.MEDIA_STORAGE === 's3'
if (useBlob && !process.env.BLOB_READ_WRITE_TOKEN)
  console.warn(
    'MEDIA_STORAGE=blob, но BLOB_READ_WRITE_TOKEN не задан: загрузка картинок не сработает',
  )
const S3_VARS = ['S3_ENDPOINT', 'S3_BUCKET', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY'] as const
if (useS3 && S3_VARS.some((name) => !process.env[name]))
  console.warn(
    `MEDIA_STORAGE=s3, но не заданы ${S3_VARS.join(', ')}: загрузка картинок не сработает`,
  )

/** Менеджеру в админке — только заказы, оплаты и заявки (владелец, 15.12.2026). */
const FOR_MANAGER = new Set([
  'orders',
  'order-payments',
  'payments',
  'course-requests',
  'client-notices',
])
const fromManager = ({ user }: { user: unknown }) =>
  (user as { role?: string } | null)?.role === 'manager'

/**
 * Раздел нашего меню (src/lib/adminMenu.ts): в списке таблиц самой Payload его нет (group: false),
 * страницы работают как обычно. Вкладка «API» скрыта — она для разработчика.
 */
function inMenu(collection: CollectionConfig): CollectionConfig {
  const hidden = FOR_MANAGER.has(collection.slug) ? collection.admin?.hidden : fromManager
  return { ...collection, admin: { ...collection.admin, group: false, hideAPIURL: true, hidden } }
}

export default buildConfig({
  secret: process.env.PAYLOAD_SECRET || '',
  // Языки содержимого, как на cad.kz: русский — основной, казахский и английский — переводы
  // (этап 9). Переводятся только поля с translated() из src/cms/fields.ts.
  localization: {
    locales: [
      { code: 'ru', label: 'Русский' },
      { code: 'kk', label: 'Қазақша' },
      { code: 'en', label: 'English' },
    ],
    defaultLocale: 'ru',
    fallback: true,
    // Пока сайт только на русском (переводы — позже, как на cad.kz), админка правит одну русскую
    // версию: выбор «Қазақша» вёл к правке невидимой на сайте копии. Языки в базе остаются —
    // вернуть их в админку — убрать эту строку (решение 18.12.2026).
    filterAvailableLocales: ({ locales }) => locales.filter((locale) => locale.code === 'ru'),
  },
  db: postgresAdapter({
    // На хостинге каждая копия сайта держит мало подключений, иначе бесплатная база упрётся в лимит.
    pool: { connectionString: process.env.DATABASE_URL || '', max: process.env.VERCEL ? 3 : 10 },
    push: pushSchema,
    migrationDir: path.resolve(dirname, 'migrations'),
  }),
  admin: {
    user: 'users',
    // Значок человека вместо Gravatar: картинка не грузится со стороннего сайта.
    avatar: 'default',
    dateFormat: 'dd.MM.yyyy HH:mm',
    meta: { titleSuffix: ' — админка Лайн-Практик' },
    importMap: {
      baseDir: dirname,
      importMapFile: path.resolve(dirname, 'app/(payload)/admin/importMap.ts'),
    },
    // Свои страницы админки (пути к компонентам — от src): расписание, Битрикс24, Telegram, перенос со старого
    // сайта, интерес к курсам, проверка старых адресов и проверка ответов Лайни.
    components: {
      beforeNavLinks: ['/components/AdminMenu/AdminNav#AdminNav'],
      graphics: {
        Icon: '/components/AdminBrand/AdminBrand#AdminIcon',
        Logo: '/components/AdminBrand/AdminBrand#AdminLogo',
      },
      views: {
        dashboard: { Component: '/components/AdminHome/AdminHome#AdminHome' },
        schedule: {
          Component: '/components/ScheduleView/ScheduleView#ScheduleView',
          path: '/schedule',
          meta: { title: 'Расписание курсов' },
        },
        letters: {
          Component: '/components/LettersView/LettersView#LettersView',
          path: '/letters',
          meta: { title: 'Письма о переменах' },
        },
        bitrix24: {
          Component: '/components/Bitrix24View/Bitrix24View#Bitrix24View',
          path: '/bitrix24',
          meta: { title: 'Битрикс24 и заявки' },
        },
        telegram: {
          Component: '/components/TelegramView/TelegramView#TelegramView',
          path: '/telegram',
          meta: { title: 'Telegram' },
        },
        legacyImport: {
          Component: '/components/ImportView/ImportView#ImportView',
          path: '/import',
          meta: { title: 'Перенос со старого сайта' },
        },
        courseInterest: {
          Component: '/components/CourseInterestView/CourseInterestView#CourseInterestView',
          path: '/course-interest',
          meta: { title: 'Интерес к курсам' },
        },
        oldAddresses: {
          Component: '/components/OldAddressesView/OldAddressesView#OldAddressesView',
          path: '/old-addresses',
          meta: { title: 'Старые адреса' },
        },
        assistantCheck: {
          Component: '/components/AssistantCheckView/AssistantCheckView#AssistantCheckView',
          path: '/assistant-check',
          meta: { title: 'Проверка Лайни' },
        },
      },
    },
  },
  i18n: {
    supportedLanguages: { ru },
    fallbackLanguage: 'ru',
    translations: {
      ru: {
        general: {
          true: 'Да',
          false: 'Нет',
          noLabel: '—',
          dashboard: 'Рабочий стол',
          locale: 'Язык',
        },
        fields: { toggleBlock: 'Свернуть или развернуть' },
      },
    },
  },
  collections: [
    inMenu(orders),
    inMenu(orderPayments),
    inMenu(clientNotices),
    inMenu(payments),
    inMenu(courseRequests),
    inMenu(courseSubscriptions),
    inMenu(cartDrafts),
    inMenu(promoCodes),
    inMenu(courses),
    inMenu(launches),
    inMenu(studyGroups),
    inMenu(groupMembers),
    inMenu(students),
    inMenu(courseSurveys),
    inMenu(trainers),
    inMenu(reviews),
    inMenu(courseTopics),
    inMenu(software),
    inMenu(publications),
    inMenu(pages),
    inMenu(media),
    inMenu(redirects),
    inMenu(conversations),
    inMenu(assistantKnowledge),
    inMenu(users),
    integrations,
    crmDeliveries,
    telegramMessages,
    courseStats,
    certificates,
    studentCodes,
    studentSessions,
    studentPasswordFails,
  ],
  globals: [
    {
      ...siteSettings,
      admin: { ...siteSettings.admin, group: false, hideAPIURL: true, hidden: fromManager },
    },
    {
      ...homePage,
      admin: { ...homePage.admin, group: false, hideAPIURL: true, hidden: fromManager },
    },
    {
      ...companiesPage,
      admin: { ...companiesPage.admin, group: false, hideAPIURL: true, hidden: fromManager },
    },
    {
      ...cabinetSettings,
      admin: {
        ...cabinetSettings.admin,
        group: false,
        hideAPIURL: true,
        hidden: fromManager,
      },
    },
    {
      ...coursePage,
      admin: { ...coursePage.admin, group: false, hideAPIURL: true, hidden: fromManager },
    },
    {
      ...paymentSettings,
      admin: {
        ...paymentSettings.admin,
        group: false,
        hideAPIURL: true,
        hidden: fromManager,
      },
    },
    {
      ...invoiceSettings,
      admin: {
        ...invoiceSettings.admin,
        group: false,
        hideAPIURL: true,
        hidden: fromManager,
      },
    },
    {
      ...salesSettings,
      admin: {
        ...salesSettings.admin,
        group: false,
        hideAPIURL: true,
        hidden: fromManager,
      },
    },
  ],
  plugins: [
    vercelBlobStorage({
      enabled: useBlob,
      // Сертификатов здесь нет: файлы Vercel Blob открыты всем по ссылке. Им нужно хранилище S3.
      collections: { media: true },
      // Файл из админки браузер грузит сразу в Blob: через сервер Vercel не пропускает больше 4,5 МБ.
      clientUploads: true,
      token: process.env.BLOB_READ_WRITE_TOKEN ?? '',
    }),
    // Object storage Neon по протоколу S3: адресация только path-style (документация Neon).
    s3Storage({
      enabled: useS3,
      // Сертификаты — в своей папке: по открытому адресу картинок (/api/media/file) до них не добраться.
      collections: { media: true, certificates: { prefix: 'certificates' } },
      bucket: process.env.S3_BUCKET ?? '',
      config: {
        endpoint: process.env.S3_ENDPOINT,
        region: process.env.S3_REGION || 'eu-central-1',
        forcePathStyle: true,
        credentials: {
          accessKeyId: process.env.S3_ACCESS_KEY_ID ?? '',
          secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? '',
        },
      },
    }),
  ],
})
