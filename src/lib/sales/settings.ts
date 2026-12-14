import type { Payload } from 'payload'
import { ABANDON_AFTER_DEFAULT } from '@/domain/abandonedCart.mjs'
import { counterId } from '@/domain/analytics.mjs'

/** Настройки «Сводка, напоминания, аналитика» с значениями по умолчанию. */
export type SalesSettings = {
  summary: { enabled: boolean; emails: string[] }
  abandoned: { enabled: boolean; minutes: number; unpaid: boolean }
  reminders: { enabled: boolean }
  analytics: { metrika: string; ga4: string; meta: string }
  service: { summaryDay: string | null; lastTickAt: string | null; lastTickResult: string | null }
}

const EMAIL = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]{2,}$/

/** «a@b.kz, c@d.kz; e@f.kz» → список верных адресов без повторов. */
export function emailList(value: unknown) {
  const text = typeof value === 'string' ? value : ''
  return [
    ...new Set(
      text
        .split(/[\s,;]+/)
        .map((item) => item.trim().toLowerCase())
        .filter((item) => EMAIL.test(item)),
    ),
  ]
}

export async function loadSalesSettings(payload: Payload): Promise<SalesSettings> {
  const doc = await payload.findGlobal({
    slug: 'sales-settings',
    depth: 0,
    overrideAccess: true,
  })
  const minutes = Number(doc.abandoned?.minutes)
  return {
    summary: {
      enabled: doc.summary?.enabled !== false,
      emails: emailList(doc.summary?.emails),
    },
    abandoned: {
      enabled: doc.abandoned?.enabled !== false,
      minutes: Number.isFinite(minutes) && minutes >= 30 ? minutes : ABANDON_AFTER_DEFAULT,
      unpaid: doc.abandoned?.unpaid !== false,
    },
    reminders: { enabled: doc.reminders?.enabled !== false },
    analytics: {
      metrika: counterId('metrika', doc.analytics?.metrika),
      ga4: counterId('ga4', doc.analytics?.ga4),
      meta: counterId('meta', doc.analytics?.meta),
    },
    service: {
      summaryDay: doc.service?.summaryDay ?? null,
      lastTickAt: doc.service?.lastTickAt ?? null,
      lastTickResult: doc.service?.lastTickResult ?? null,
    },
  }
}
