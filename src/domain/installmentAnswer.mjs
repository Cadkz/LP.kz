// @ts-check
// Ответ «Можно ли оплатить в рассрочку?» — про этот курс и выбранную группу (аудит 28.12.2026, № 23).
// Раньше один на все курсы: «у части курсов есть рассрочка» — и там, где платёж стоит рядом с ценой, и там,
// где цены ещё нет. Суммы уже посчитал сервер. Проверяет tests/installmentAnswer.test.mjs.

/** Общий вопрос о рассрочке из «Страница курса — общие блоки». @param {string} question */
export const isInstallmentQuestion = (question) => /рассроч/iu.test(question)

const sum = (/** @type {number} */ value) =>
  `${value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} ₸`

/**
 * @param {object} input
 * @param {{ state: string, installment: boolean,
 *   offer: { monthly: number | null, months: number | null, booking: number | null } | null } | null} input.group выбранная группа
 * @param {boolean} input.possible рассрочка у курса не выключена
 * @param {boolean} input.recorded курс в записи
 */
export function installmentAnswer({ group, possible, recorded }) {
  if (!possible) return 'У этого курса рассрочки нет.'
  const offer = group?.offer
  if (offer?.monthly && offer.months)
    return `Да. На этот курс — рассрочка Kaspi: ${sum(offer.monthly)} в месяц, ${offer.months} месяцев. Выберите её в корзине как способ оплаты. Рассрочка — для частных лиц.`
  if (group?.state === 'sale')
    return `У этой группы рассрочки нет.${offer?.booking ? ' Можно забронировать место, а остаток доплатить до старта.' : ''}`
  if (group?.state === 'reserve' && group.installment)
    return 'Да, рассрочка Kaspi на этот курс есть. Оформить её можно, когда откроется запись, — тогда же покажем платёж в месяц. Сейчас платить не нужно.'
  if (recorded)
    return 'Цену и способы оплаты сообщит менеджер. Оставьте заявку — платить сейчас не нужно.'
  return 'Цены у курса пока нет: она появится вместе с датой. Тогда же покажем и платёж в месяц, если на группу будет рассрочка Kaspi.'
}
