// @ts-check
// «Как проходит обучение» — про выбранную группу (аудит 28.12.2026, № 24): у очной группы 1С ниже стояло
// «Занятия идут онлайн». Проверяет tests/stepText.test.mjs.

/** Общая приписка в тексте об онлайн-занятиях: неправда, когда у курса уже есть очная группа. */
const ON_REQUEST = /\s*Очно — по запросу(?: и для компаний)?\./u

/**
 * Текст шага: у очной группы — «Текст для очной группы» из админки (пусто — общий). У онлайн-группы
 * курса, где есть и очная, вместо «очно — по запросу» называем её даты.
 * @param {{ text: string, offline: string | null }} step
 * @param {{ format: string } | null} group выбранная группа
 * @param {{ format: string, period: string }[]} groups все группы курса
 */
export function stepText(step, group, groups) {
  if (group?.format === 'offline') return step.offline ?? step.text
  const offline = groups.find((item) => item.format === 'offline')
  return offline && ON_REQUEST.test(step.text)
    ? step.text.replace(ON_REQUEST, ` Есть и очная группа: ${offline.period}.`)
    : step.text
}
