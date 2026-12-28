/** Блоки карточки заказа узнают друг от друга, что заказ поменялся: возврат ↔ письма о переменах. */
export const ORDER_CHANGED = 'lp:order-changed'

export const orderChanged = () => window.dispatchEvent(new Event(ORDER_CHANGED))
