// Отдельно и без других импортов: деньги, банк и места зовут друг друга по кругу, а эти ответы нужны им
// уже при загрузке.

/** Кто нажал: учётная запись и имя, которое останется в истории. */
export type Who = { id: number; name: string }

export type MoneyReply =
  | { ok: true; message: string }
  | { ok: false; status: 400 | 404 | 409 | 502; error: string }

export const fail = (status: 400 | 404 | 409 | 502, error: string): MoneyReply => ({
  ok: false,
  status,
  error,
})

export const NO_ORDER = fail(404, 'Заказ не найден.')
export const CHANGED = fail(409, 'Заказ только что изменился. Посмотрите новые суммы и повторите.')
