import { cache } from 'react'
import { type Contacts, toContacts } from '@/domain/contacts.mjs'
import { cms } from './payload'

export type { Contacts }

/** Контакты из «Контакты и подвал»: один запрос на страницу (шапка, подвал и «Контакты»). */
export const getContacts = cache(async (): Promise<Contacts> => {
  const payload = await cms()
  const settings = await payload.findGlobal({ slug: 'site-settings', depth: 0 })
  return toContacts(settings)
})
