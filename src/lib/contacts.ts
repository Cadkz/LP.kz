import { cache } from 'react'
import { type Contacts, toContacts } from '@/domain/contacts.mjs'
import { cms } from './payload'

export type { Contacts }

/** «Контакты и подвал» целиком: один запрос на страницу (шапка, подвал, «Контакты», главная). */
export const getSiteSettings = cache(async () => {
  const payload = await cms()
  return payload.findGlobal({ slug: 'site-settings', depth: 0 })
})

/** Контакты из «Контакты и подвал». */
export const getContacts = cache(async (): Promise<Contacts> => toContacts(await getSiteSettings()))
