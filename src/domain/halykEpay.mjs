// Оплата картой через Halyk ePay 2.0 (этап 5). Здесь — правила без сети и базы: адреса банка,
// настройки из переменных, номер платежа, разбор ответа «Проверка статуса оплаты». Сеть подаётся
// снаружи (fetch), чтобы логику можно было проверить без банка. Документация — epayment.kz/docs.
//
// Схема: сервер берёт у банка токен на конкретный платёж (номер, сумма, терминал, адрес
// уведомления, секрет) → браузер открывает страницу Halyk (halyk.pay) → банк присылает
// уведомление на postLink → сервер сам спрашивает банк о статусе платежа и только тогда ставит
// «оплачено». Возврат браузера на сайт ничего не решает — он тоже лишь запускает проверку в банке.

import { randomInt, timingSafeEqual } from 'node:crypto'

/** Адреса банка: тестовый контур и рабочий. */
export const EPAY_URLS = {
  test: {
    token: 'https://test-epay-oauth.epayment.kz/oauth2/token',
    script: 'https://test-epay.epayment.kz/payform/payment-api.js',
    api: 'https://test-epay-api.epayment.kz',
  },
  live: {
    token: 'https://epay-oauth.homebank.kz/oauth2/token',
    script: 'https://epay.homebank.kz/payform/payment-api.js',
    api: 'https://epay-api.homebank.kz',
  },
}

/**
 * Общий тестовый терминал банка «Оплаты» — опубликован для всех на
 * https://epayment.kz/docs/Test-credentials, это не секрет и денег за ним нет. Им тестовая копия
 * сайта работает без настроек. Свой терминал (боевой) — только из переменных окружения.
 */
export const EPAY_PUBLIC_TEST = {
  clientId: 'test',
  clientSecret: 'yF587AV9Ms94qN2QShFzVR3vFnWkhjbAK3sG',
  terminalId: '67e34d63-102f-4bd1-898e-370781d0074d',
}

/** Права токена — как в примерах банка. */
const SCOPE = 'webapi usermanagement email_send verification statement statistics payment'
const TIMEOUT_MS = 15_000

/**
 * Настройки оплаты из переменных окружения.
 * HALYK_EPAY_MODE: test — тестовый контур банка, live — настоящие деньги, off — выключено.
 * Пусто: на тестовой копии сайта (APP_MODE=demo) — test, на рабочем — выключено.
 * Тестовый режим — всегда на общем тестовом терминале банка, даже если вписаны боевые ключи: тестовый
 * контур их не знает, а так режим переключается одной переменной. В рабочем без всех трёх
 * ключей оплата выключена: лучше «ссылку пришлёт менеджер», чем ошибка на странице банка.
 * @param {Record<string, string | undefined>} env
 * @returns {null | { mode: 'test' | 'live', clientId: string, clientSecret: string, terminalId: string, ownKeys: boolean }}
 */
export function epayConfig(env) {
  const raw = (env.HALYK_EPAY_MODE ?? '').trim().toLowerCase()
  const mode = raw || (env.APP_MODE === 'demo' ? 'test' : 'off')
  if (mode !== 'test' && mode !== 'live') return null
  if (mode === 'test') return { mode, ...EPAY_PUBLIC_TEST, ownKeys: false }
  const own = {
    clientId: (env.HALYK_EPAY_CLIENT_ID ?? '').trim(),
    clientSecret: (env.HALYK_EPAY_CLIENT_SECRET ?? '').trim(),
    terminalId: (env.HALYK_EPAY_TERMINAL_ID ?? '').trim(),
  }
  const complete = Boolean(own.clientId && own.clientSecret && own.terminalId)
  return complete ? { mode, ...own, ownKeys: true } : null
}

/**
 * Номер платежа для банка: только цифры, 6–15 знаков, уникален на терминале. Каждая попытка
 * оплаты — свой номер (банк не принимает номер повторно). Дата (ГГММДД) + 9 случайных цифр:
 * тестовый терминал общий для всех магазинов, случайная часть не даёт совпасть с чужими.
 * @param {Date} now
 * @param {(max: number) => number} [random]
 */
export function makeInvoiceId(now, random = randomInt) {
  const date = new Date(now.getTime() + 5 * 60 * 60 * 1000).toISOString().slice(2, 10)
  let tail = ''
  for (let i = 0; i < 9; i++) tail += String(random(10))
  return `${date.replaceAll('-', '')}${tail}`
}

/** Описание платежа для банка: не длиннее 125 байт (кириллица — 2 байта на букву). */
export function paymentDescription(orderNumber) {
  const text = `Оплата заказа ${orderNumber}, Лайн-Практик`
  return Buffer.byteLength(text) <= 125 ? text : `Оплата заказа ${orderNumber}`.slice(0, 60)
}

/** Телефон для страницы банка: 11 цифр (7XXXXXXXXXX) или ничего. */
export function epayPhone(phone) {
  const digits = String(phone ?? '').replace(/\D/g, '')
  if (digits.length === 11 && (digits.startsWith('7') || digits.startsWith('8')))
    return `7${digits.slice(1)}`
  if (digits.length === 10) return `7${digits}`
  return undefined
}

/** Секрет платежа совпал с тем, что сервер отдал банку (сравнение без утечки по времени). */
export function sameSecret(expected, received) {
  if (typeof expected !== 'string' || typeof received !== 'string' || !expected) return false
  const a = Buffer.from(expected)
  const b = Buffer.from(received)
  return a.length === b.length && timingSafeEqual(a, b)
}

/**
 * @typedef {{
 *   state: 'paid' | 'hold' | 'failed' | 'refunded' | 'pending' | 'mismatch',
 *   bank: string,
 *   transactionId?: string,
 *   cardMask?: string,
 *   reference?: string,
 *   approvalCode?: string,
 *   reason?: string,
 *   refunded?: number,
 * }} BankStatus
 */

/** Ошибка связи с банком или отказ банка. Текст без ключей — его можно писать в журнал. */
export class EpayError extends Error {
  /**
   * Банк ответил отказом (4xx): ключи, терминал или сам запрос он не принимает — повтор не поможет.
   * Сбой (5xx) и молчание — не отказ: через минуту может заработать.
   */
  refused = false
}

/** Попытка, которой банк не дал начаться: карту человек ещё не вводил (`bankStatus` попытки). */
export const NOT_STARTED = 'ОТКАЗ ДО ОПЛАТЫ'
/** Сколько помним такой отказ: потом страница снова предлагает карту как обычно. */
const REFUSED_MS = 60 * 60_000

/**
 * Карта сейчас не работает: последняя попытка заказа — недавний отказ банка до страницы оплаты.
 * @param {{ state: string, bankStatus?: string | null, createdAt: string } | null} attempt
 * @param {Date} now
 */
export const cardRefused = (attempt, now) =>
  attempt?.state === 'failed' &&
  attempt.bankStatus === NOT_STARTED &&
  now.getTime() - new Date(attempt.createdAt).getTime() < REFUSED_MS

/**
 * Итог проверки статуса платежа в банке.
 *  - paid — деньги списаны (CHARGE) и сумма, валюта, терминал совпали;
 *  - hold — сумма заблокирована (AUTH): двухстадийный терминал, нужно подтвердить списание;
 *  - failed — оплата не прошла (отказ, ошибка 3-D Secure, отмена блокировки);
 *  - refunded — деньги вернули;
 *  - pending — платежа ещё нет или банк его обрабатывает (спросить позже);
 *  - mismatch — банк сообщил об оплате, но сумма или терминал не те: разбирается человек.
 * @param {any} reply Ответ check-status (JSON).
 * @param {{ amount: number, terminalId: string }} expected
 * @returns {BankStatus}
 */
export function readPaymentStatus(reply, expected) {
  const code = String(reply?.resultCode ?? '')
  const tx = reply?.transaction ?? null
  if (code === '102' || code === '107') return { state: 'pending', bank: code }
  if (code === '101') return { state: 'failed', bank: 'REJECT', reason: 'Банк отклонил оплату' }
  if (code !== '100' || !tx) return { state: 'pending', bank: code || 'нет ответа' }
  const status = String(tx.statusName ?? '').toUpperCase()
  const details = {
    bank: status,
    transactionId: tx.id ? String(tx.id) : undefined,
    cardMask: tx.cardMask ? String(tx.cardMask) : undefined,
    reference: tx.reference ? String(tx.reference) : undefined,
    approvalCode: tx.approvalCode ? String(tx.approvalCode) : undefined,
    reason: tx.reason ? String(tx.reason) : undefined,
  }
  const refunded = refundedSum(tx, status, expected.amount)
  if (refunded) return { ...details, state: 'refunded', refunded }
  if (status === 'CHARGE' || status === 'AUTH') {
    const amount = Number(tx.amount)
    // terminalID — идентификатор терминала, как в настройках; terminal — короткий номер точки
    // продаж (например 98120001), с ним не сравниваем (решение 14.12.2026).
    const terminal = String(tx.terminalID ?? '')
    const currency = String(tx.currency ?? 'KZT').toUpperCase()
    const okAmount = Number.isFinite(amount) && Math.abs(amount - expected.amount) < 0.005
    const okTerminal = !terminal || terminal === expected.terminalId
    if (!okAmount || !okTerminal || currency !== 'KZT')
      return {
        ...details,
        state: 'mismatch',
        reason: `Банк сообщил об оплате ${tx.amount} ${currency} на терминал ${terminal || '—'}, ждали ${expected.amount} KZT`,
      }
    return { ...details, state: status === 'CHARGE' ? 'paid' : 'hold' }
  }
  if (['FAILED', 'REJECT', '3D', 'CANCEL', 'CANCEL_OLD'].includes(status))
    return { ...details, state: 'failed' }
  return { ...details, state: 'pending' }
}

/**
 * Сколько банк вернул клиенту по платежу; 0 — не возвращал. В ответе банка: `orgAmount` — сколько списали
 * сначала, `payoutAmount` — сколько вернули, `amount` — сколько осталось (пример в документации банка:
 * 22,22 = 10 + 12,22). Состояние «возврат», а сумм нет или они не сходятся с платежом — вернули всё.
 * @param {any} tx
 * @param {string} status
 * @param {number} paid сколько списали по нашему платежу
 */
function refundedSum(tx, status, paid) {
  if (status !== 'REFUND' && status !== 'CHARGE') return 0
  const near = (/** @type {number} */ a, /** @type {number} */ b) => Math.abs(a - b) < 0.005
  const payout = Number(tx.payoutAmount) || 0
  const first = Number(tx.orgAmount) || 0
  const now = Number(tx.amount) || 0
  // Списано не полностью или возврат: оставшееся и возвращённое вместе дают весь платёж.
  if (payout > 0 && payout <= paid + 0.005 && near(first, paid) && near(payout + now, paid))
    return Math.round(payout)
  if (status !== 'REFUND') return 0
  if (near(first, paid) && now > 0 && now < paid - 0.005) return Math.round(paid - now)
  return payout > 0 && payout < paid && near(payout + now, paid) ? Math.round(payout) : paid
}

/** Страница банка живёт около 20 минут (срок токена на платёж). */
export const BANK_PAGE_MS = 20 * 60_000

/**
 * Попытка ещё в работе у банка: платёж начат, но не закончен, — или банк про неё ещё не спрашивали.
 * Пока это так, другой способ оплаты не предлагаем: иначе человек заплатит дважды. Ответы 102 и 107 —
 * платежа нет.
 * @param {{ state: string, bankStatus?: string | null, checkedAt?: string | null, createdAt: string }} attempt
 * @param {Date} now
 */
export function attemptBusy(attempt, now) {
  if (attempt.state !== 'new') return false
  const bank = attempt.bankStatus ?? ''
  if (bank === 'AUTH') return true
  if (now.getTime() - new Date(attempt.createdAt).getTime() > BANK_PAGE_MS) return false
  return !attempt.checkedAt || /^[A-Z]/.test(bank)
}

/**
 * Клиент банка. Секреты в ошибки не попадают.
 * @param {{ mode: 'test' | 'live', clientId: string, clientSecret: string, terminalId: string }} config
 * @param {typeof globalThis.fetch} fetch
 */
export function createEpayClient(config, fetch) {
  const urls = EPAY_URLS[config.mode]

  /** @param {string} what @param {string} url @param {RequestInit} init */
  async function request(what, url, init) {
    let response
    try {
      response = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) })
    } catch (error) {
      const reason =
        error instanceof Error && error.name === 'TimeoutError' ? 'нет ответа' : 'нет связи'
      throw new EpayError(`Halyk ePay, ${what}: ${reason}`)
    }
    const text = await response.text()
    let body = null
    try {
      body = text ? JSON.parse(text) : null
    } catch {
      body = null
    }
    return { status: response.status, ok: response.ok, body, text: text.slice(0, 200) }
  }

  /**
   * Токен. С полями платежа — токен на этот платёж (его получает браузер для halyk.pay), без
   * них — служебный, для проверки статуса и подтверждения списания.
   * @param {Record<string, string>} [extra]
   */
  async function token(extra = {}) {
    const form = new FormData()
    form.set('grant_type', 'client_credentials')
    form.set('scope', SCOPE)
    form.set('client_id', config.clientId)
    form.set('client_secret', config.clientSecret)
    form.set('terminal', config.terminalId)
    for (const [key, value] of Object.entries(extra)) form.set(key, value)
    const reply = await request('токен', urls.token, { method: 'POST', body: form })
    if (!reply.ok || typeof reply.body?.access_token !== 'string') {
      const error = new EpayError(
        `Halyk ePay, токен: ответ ${reply.status}${reply.body?.message ? ` — ${String(reply.body.message).slice(0, 120)}` : ''}`,
      )
      // 408 и 429 — «подождите», а не отказ.
      error.refused =
        reply.status >= 400 && reply.status < 500 && reply.status !== 408 && reply.status !== 429
      throw error
    }
    return reply.body
  }

  /**
   * Токен на платёж.
   * @param {{ invoiceId: string, amount: number, secretHash: string, postLink: string, failurePostLink: string }} payment
   */
  function paymentToken(payment) {
    return token({
      invoiceID: payment.invoiceId,
      secret_hash: payment.secretHash,
      amount: String(payment.amount),
      currency: 'KZT',
      postLink: payment.postLink,
      failurePostLink: payment.failurePostLink,
    })
  }

  /** Статус платежа по номеру (ответ банка как есть). @param {string} invoiceId */
  async function status(invoiceId) {
    const auth = await token()
    const reply = await request(
      'проверка статуса',
      `${urls.api}/check-status/payment/transaction/${encodeURIComponent(invoiceId)}`,
      { method: 'GET', headers: { Authorization: `Bearer ${auth.access_token}` } },
    )
    if (reply.body && typeof reply.body === 'object' && 'resultCode' in reply.body)
      return reply.body
    throw new EpayError(`Halyk ePay, проверка статуса: ответ ${reply.status}`)
  }

  /** Подтвердить списание заблокированной суммы (двухстадийный терминал). @param {string} transactionId */
  async function charge(transactionId) {
    const auth = await token()
    const reply = await request(
      'подтверждение списания',
      `${urls.api}/operation/${encodeURIComponent(transactionId)}/charge`,
      { method: 'POST', headers: { Authorization: `Bearer ${auth.access_token}` } },
    )
    if (!reply.ok)
      throw new EpayError(`Halyk ePay, подтверждение списания: ответ ${reply.status} ${reply.text}`)
  }

  return {
    mode: config.mode,
    terminalId: config.terminalId,
    script: urls.script,
    token,
    paymentToken,
    status,
    charge,
  }
}
