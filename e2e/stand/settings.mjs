// Настройки сайта на стенде автопроверки. Файл .env не читается: ключей и адресов настоящих
// служб здесь нет и быть не может.

export const SITE_PORT = 3200
export const OUTSIDE_PORT = 3201
export const SMTP_PORT = 3202
export const SITE_URL = `http://localhost:${SITE_PORT}`
export const OUTSIDE_URL = `http://127.0.0.1:${OUTSIDE_PORT}`

export const ADMIN = { email: 'admin@example.test', password: 'stand-admin-password-2026' }

export const DATABASE_URL = process.env.E2E_DATABASE_URL || 'postgres://lp:lp@127.0.0.1:5432/lp_e2e'

/** База стенда стирается при каждом запуске — только своя, на этом компьютере. */
export function checkDatabase() {
  const url = new URL(DATABASE_URL)
  const name = url.pathname.slice(1)
  if (!['127.0.0.1', 'localhost'].includes(url.hostname) || !/^[a-z0-9_]+_e2e$/.test(name))
    throw new Error(
      'E2E_DATABASE_URL: нужна база на этом компьютере (127.0.0.1) с именем на _e2e — она стирается.',
    )
  return { url, name }
}

/** Окружение сайта: всё, чего нет в списке и что похоже на ключи, убираем. */
export function siteEnv() {
  const secret =
    /^(BITRIX24|HALYK|SMTP|MAIL|MODEL|OPENAI|VOICE|TELEGRAM|S3|BLOB|MEDIA|COURSE|VERCEL)_?/
  const own = Object.fromEntries(Object.entries(process.env).filter(([name]) => !secret.test(name)))
  return {
    ...own,
    DATABASE_URL,
    DB_SCHEMA_MODE: 'migrate',
    PAYLOAD_SECRET: 'stand-secret-not-for-real-sites-0123456789',
    APP_MODE: 'demo',
    SITE_URL,
    CRON_SECRET: 'stand-cron-secret-0123456789abcdef',
    // Пустая строка, а не «нет переменной»: иначе Next.js возьмёт значение из файла .env.
    BITRIX24_WEBHOOK_URL: '',
    TELEGRAM_BOT_TOKEN: '',
    MODEL_API_KEY: '',
    OPENAI_API_KEY: '',
    MEDIA_STORAGE: '',
    BLOB_READ_WRITE_TOKEN: '',
    HALYK_EPAY_MODE: 'test',
    HALYK_EPAY_CLIENT_ID: '',
    HALYK_EPAY_CLIENT_SECRET: '',
    HALYK_EPAY_TERMINAL_ID: '',
    COURSE_SCHEDULE_URL: `${OUTSIDE_URL}/schedule.csv`,
    SMTP_HOST: '127.0.0.1',
    SMTP_PORT: String(SMTP_PORT),
    SMTP_USER: 'site@example.test',
    SMTP_PASSWORD: 'stand',
    MAIL_FROM: 'Стенд <site@example.test>',
    E2E_OUTSIDE_URL: OUTSIDE_URL,
  }
}
