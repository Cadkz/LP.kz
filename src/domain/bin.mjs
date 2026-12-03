// @ts-check
// БИН и ИИН Казахстана: 12 цифр, последняя — контрольная. Проверяем на сайте, чтобы в счёт
// не попал номер с опечаткой: бухгалтерия покупателя такой счёт не проведёт.

/** Веса первого и второго прохода (правило расчёта контрольного разряда ИИН/БИН). */
const FIRST = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
const SECOND = [3, 4, 5, 6, 7, 8, 9, 10, 11, 1, 2]

/**
 * @param {number[]} digits первые 11 цифр
 * @param {number[]} weights
 */
const sum = (digits, weights) =>
  digits.reduce((total, digit, index) => total + digit * (weights[index] ?? 0), 0) % 11

/**
 * БИН (ИИН) без пробелов, если 12 цифр и контрольная цифра сходится; иначе null.
 * @param {unknown} value
 */
export function normalizeBin(value) {
  if (typeof value !== 'string') return null
  const text = value.replace(/[\s-]/g, '')
  if (!/^\d{12}$/.test(text)) return null
  const digits = [...text].map(Number)
  const head = digits.slice(0, 11)
  let control = sum(head, FIRST)
  if (control === 10) control = sum(head, SECOND)
  if (control === 10 || control !== digits[11]) return null
  return text
}
