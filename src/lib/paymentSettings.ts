import type { Payload } from 'payload'
import {
  BOOKING_DEFAULTS,
  type BookingSettings,
  INSTALLMENT_DEFAULTS,
  type InstallmentSettings,
} from '@/domain/cart.mjs'

export type PaymentSettings = {
  installment: InstallmentSettings & { enabled: boolean }
  booking: BookingSettings & { enabled: boolean }
}

const num = (value: unknown, fallback: number) =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback

/**
 * Настройки рассрочки и брони из админки («Заказы и заявки» → «Оплата: рассрочка и бронь»).
 * Пока настройки ни разу не сохраняли — значения по умолчанию (ответы владельца 07.12).
 */
export async function loadPaymentSettings(payload: Payload): Promise<PaymentSettings> {
  const doc = await payload.findGlobal({ slug: 'payment-settings', overrideAccess: true, depth: 0 })
  const saved = Boolean(doc.updatedAt)
  const installment = doc.installment ?? {}
  const booking = doc.booking ?? {}
  return {
    installment: {
      enabled: saved ? installment.enabled !== false : INSTALLMENT_DEFAULTS.enabled,
      minPrice: num(installment.minPrice, INSTALLMENT_DEFAULTS.minPrice),
      months: num(installment.months, INSTALLMENT_DEFAULTS.months),
      markup: num(installment.markup, INSTALLMENT_DEFAULTS.markup),
      noMarkup: saved
        ? (installment.noMarkup ?? []).map((row) => row.word.trim()).filter(Boolean)
        : [...INSTALLMENT_DEFAULTS.noMarkup],
    },
    booking: {
      enabled: saved ? booking.enabled !== false : BOOKING_DEFAULTS.enabled,
      threshold: num(booking.threshold, BOOKING_DEFAULTS.threshold),
      high: num(booking.high, BOOKING_DEFAULTS.high),
      low: num(booking.low, BOOKING_DEFAULTS.low),
      cancelDays: num(booking.cancelDays, BOOKING_DEFAULTS.cancelDays),
    },
  }
}

/**
 * Оплата картой на сайте (Halyk ePay, этап 5). Пока не подключена: кнопка не ведёт на страницу
 * банка, менеджер присылает ссылку сам — и тексты корзины говорят именно так.
 */
export const cardOnline = () => false
