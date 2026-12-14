import type { Payload } from 'payload'
import { astanaToday } from '@/domain/courseSchedule.mjs'
import { dateToDay } from '@/domain/launchSync.mjs'
import { normalizePromo, type Promo, promoLabel, promoProblem } from '@/domain/promo.mjs'
import type { PromoCode } from '../../../payload-types'

/** Промокод в корзине, как его видит покупатель. */
export type PromoState =
  | { code: string; ok: true; label: string; note: string | null }
  | { code: string; ok: false; error: string }

const relIds = (value: PromoCode['courses']) =>
  (value ?? []).map((item) => (typeof item === 'object' ? item.id : item))

export function toPromo(doc: PromoCode): Promo {
  return {
    code: doc.code,
    active: doc.active !== false,
    kind: doc.kind === 'amount' ? 'amount' : 'percent',
    value: doc.value ?? 0,
    validFrom: dateToDay(doc.validFrom) || null,
    validUntil: dateToDay(doc.validUntil) || null,
    maxUses: doc.maxUses && doc.maxUses > 0 ? doc.maxUses : null,
    uses: doc.uses ?? 0,
    courses: relIds(doc.courses),
  }
}

/**
 * Промокод из корзины: найден и действует — правило скидки; иначе — понятная причина. Пусто —
 * промокода нет (null, null).
 */
export async function loadPromo(
  payload: Payload,
  raw: unknown,
): Promise<{ promo: Promo | null; state: PromoState | null; id: number | null }> {
  const typed = typeof raw === 'string' ? raw.trim() : ''
  if (!typed) return { promo: null, state: null, id: null }
  const code = normalizePromo(typed)
  const found = code
    ? (
        await payload.find({
          collection: 'promo-codes',
          where: { code: { equals: code } },
          limit: 1,
          depth: 0,
          overrideAccess: true,
        })
      ).docs[0]
    : undefined
  const promo = found ? toPromo(found) : null
  const problem = promoProblem(promo, astanaToday())
  if (problem || !promo || !found)
    return {
      promo: null,
      state: {
        code: code || typed.slice(0, 30),
        ok: false,
        error: problem ?? 'Такого промокода нет.',
      },
      id: null,
    }
  return {
    promo,
    state: {
      code: promo.code,
      ok: true,
      label: promoLabel(promo),
      note: promo.courses.length ? 'Скидка — только на курсы из акции.' : null,
    },
    id: found.id,
  }
}
