// Контакты из «Контакты и подвал» (админка) в вид для шапки и подвала.

import { isMobilePhone } from './phone.mjs'

/**
 * Ссылка WhatsApp из номера в любом виде. Пусто — ссылки нет.
 * @param {string | null | undefined} value
 */
export function whatsappHref(value) {
  const digits = String(value ?? '').replace(/\D/g, '')
  return digits.length >= 10 ? `https://wa.me/${digits}` : null
}

/**
 * Номер для ссылки tel: — только цифры и плюс.
 * @param {string | null | undefined} value
 */
export function telHref(value) {
  const tel = String(value ?? '').replace(/[^\d+]/g, '')
  return tel ? `tel:${tel}` : null
}

/**
 * Ссылка, которую можно открыть: только https и http, без пробелов вокруг.
 * @param {string | null | undefined} value
 */
export function safeUrl(value) {
  const url = String(value ?? '').trim()
  return /^https?:\/\/\S+$/i.test(url) ? url : null
}

/**
 * @typedef {{ label: string, tel: string }} Phone
 * @typedef {{ network: string, url: string }} Social
 * @typedef {{
 *   phones: { label: string, href: string, mobile: boolean }[],
 *   callPhone: { label: string, href: string, mobile: boolean } | null,
 *   whatsappHref: string | null,
 *   telegramHref: string | null,
 *   email: string | null,
 *   address: string | null,
 *   hours: string | null,
 *   mapUrl: string | null,
 *   socials: Social[],
 *   footerText: string | null,
 * }} Contacts
 */

/**
 * Настройки из CMS → контакты. Строки без номера и соцсети без ссылки пропускаются.
 * @param {object | null | undefined} settings
 * @returns {Contacts}
 */
export function toContacts(settings) {
  const s = /** @type {Record<string, any>} */ (settings ?? {})
  const text = (/** @type {unknown} */ value) => {
    const trimmed = typeof value === 'string' ? value.trim() : ''
    return trimmed || null
  }
  /** @type {Phone[]} */
  const phones = Array.isArray(s.phones) ? s.phones : []
  /** @type {Social[]} */
  const socials = Array.isArray(s.socials) ? s.socials : []
  const list = phones.flatMap((phone) => {
    const href = telHref(phone?.tel)
    return href && phone.label
      ? [{ label: phone.label, href, mobile: isMobilePhone(phone.tel) }]
      : []
  })
  return {
    phones: list,
    // «Позвоните …» в текстах сайта и письмах — мобильный (владелец 07.12.2026: до городского
    // не дозвониться), городской — только если мобильного в настройках нет.
    callPhone: list.find((phone) => phone.mobile) ?? list[0] ?? null,
    whatsappHref: whatsappHref(s.whatsapp),
    telegramHref: safeUrl(s.telegram),
    email: text(s.email),
    address: text(s.address),
    hours: text(s.hours),
    mapUrl: safeUrl(s.mapUrl),
    socials: socials.flatMap((social) => {
      const url = safeUrl(social?.url)
      return url && social.network ? [{ network: social.network, url }] : []
    }),
    footerText: text(s.footerText),
  }
}
