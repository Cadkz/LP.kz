import type { Payload } from 'payload'
import { astanaClock, summaryDue } from '@/domain/reminders.mjs'
import { crmGateway, crmLive } from '../crm/gateway'
import { deliverDue } from '../crm/outbox'
import { remindDrafts, remindUnpaid } from './drafts'
import { sendReminders } from './reminders'
import { loadSalesSettings } from './settings'
import { sendMorningSummary } from './summary'

/** Что сделал один запуск планировщика — коротко, для админки и ответа. */
export type TickReport = Record<string, number | string | boolean>

/** Шаг планировщика: ошибка одного шага не мешает остальным. */
async function step(report: TickReport, name: string, work: () => Promise<number | boolean>) {
  try {
    report[name] = await work()
  } catch (error) {
    console.error(`Планировщик, шаг «${name}»:`, error)
    report[name] = 'ошибка'
  }
}

/**
 * Один запуск планировщика (раз в 10 минут внешним сервисом и раз в сутки Vercel): брошенные
 * корзины, неоплаченные заказы, напоминания о старте, утренняя сводка, досылка очереди Битрикс24.
 * Каждый шаг сам помнит, что уже сделал, — частые или повторные запуски ничего не задваивают.
 */
export async function runTick(payload: Payload, now = new Date()): Promise<TickReport> {
  const settings = await loadSalesSettings(payload)
  const report: TickReport = {}
  if (settings.abandoned.enabled)
    await step(report, 'abandoned', () => remindDrafts(payload, now, settings.abandoned.minutes))
  if (settings.abandoned.unpaid)
    await step(report, 'unpaid', () => remindUnpaid(payload, now, settings.abandoned.minutes))
  if (settings.reminders.enabled) await step(report, 'reminders', () => sendReminders(payload, now))
  if (settings.summary.enabled && summaryDue(settings.service.summaryDay, now)) {
    // Отметку ставим до отправки: два запуска подряд не пришлют сводку дважды.
    await payload.updateGlobal({
      slug: 'sales-settings',
      data: { service: { ...settings.service, summaryDay: astanaClock(now).day } },
      overrideAccess: true,
      depth: 0,
    })
    await step(report, 'summary', () => sendMorningSummary(payload, now, settings))
  }
  if (crmLive()) await step(report, 'crm', async () => deliverDue(payload, crmGateway(), 10, now))
  const text = Object.entries(report)
    .map(([name, value]) => `${name}: ${value}`)
    .join(', ')
  await payload.updateGlobal({
    slug: 'sales-settings',
    data: {
      service: {
        summaryDay:
          report.summary === undefined ? settings.service.summaryDay : astanaClock(now).day,
        lastTickAt: now.toISOString(),
        lastTickResult: text || 'нечего делать',
      },
    },
    overrideAccess: true,
    depth: 0,
  })
  return report
}
