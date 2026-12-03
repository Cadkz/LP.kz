// @ts-check
// Сумма прописью для счёта на оплату: «Сто двадцать тысяч тенге 00 тиын».

const ONES = {
  m: ['', 'один', 'два', 'три', 'четыре', 'пять', 'шесть', 'семь', 'восемь', 'девять'],
  f: ['', 'одна', 'две', 'три', 'четыре', 'пять', 'шесть', 'семь', 'восемь', 'девять'],
}
const TEENS = [
  'десять',
  'одиннадцать',
  'двенадцать',
  'тринадцать',
  'четырнадцать',
  'пятнадцать',
  'шестнадцать',
  'семнадцать',
  'восемнадцать',
  'девятнадцать',
]
const TENS = [
  '',
  '',
  'двадцать',
  'тридцать',
  'сорок',
  'пятьдесят',
  'шестьдесят',
  'семьдесят',
  'восемьдесят',
  'девяносто',
]
const HUNDREDS = [
  '',
  'сто',
  'двести',
  'триста',
  'четыреста',
  'пятьсот',
  'шестьсот',
  'семьсот',
  'восемьсот',
  'девятьсот',
]

/** Разряды: род числительного и формы слова для 1, 2–4, 5+. */
const SCALES = /** @type {const} */ ([
  { gender: 'm', forms: ['', '', ''] },
  { gender: 'f', forms: ['тысяча', 'тысячи', 'тысяч'] },
  { gender: 'm', forms: ['миллион', 'миллиона', 'миллионов'] },
  { gender: 'm', forms: ['миллиард', 'миллиарда', 'миллиардов'] },
])

/**
 * Форма слова по числу: 1 тысяча, 2 тысячи, 5 тысяч.
 * @param {number} n
 * @param {readonly string[]} forms
 */
function plural(n, forms) {
  const last = n % 10
  const lastTwo = n % 100
  if (lastTwo >= 11 && lastTwo <= 19) return forms[2]
  if (last === 1) return forms[0]
  if (last >= 2 && last <= 4) return forms[1]
  return forms[2]
}

/**
 * Число от 0 до 999 словами.
 * @param {number} n
 * @param {'m' | 'f'} gender
 */
function triad(n, gender) {
  const words = [HUNDREDS[Math.floor(n / 100)]]
  const rest = n % 100
  if (rest >= 10 && rest <= 19) words.push(TEENS[rest - 10])
  else words.push(TENS[Math.floor(rest / 10)], ONES[gender][rest % 10])
  return words.filter(Boolean).join(' ')
}

/**
 * Целое число словами, с маленькой буквы: 120000 → «сто двадцать тысяч».
 * @param {number} value от 0 до 999 999 999 999
 */
export function numberWords(value) {
  if (!Number.isSafeInteger(value) || value < 0 || value >= 1e12)
    throw new Error('Сумма вне допустимого диапазона')
  if (value === 0) return 'ноль'
  const parts = []
  let rest = value
  for (const scale of SCALES) {
    const n = rest % 1000
    rest = Math.floor(rest / 1000)
    if (n === 0) continue
    const word = plural(n, scale.forms)
    parts.unshift([triad(n, scale.gender), word].filter(Boolean).join(' '))
  }
  return parts.join(' ')
}

/**
 * Сумма в тиынах словами для счёта: «Сто двадцать тысяч тенге 00 тиын».
 * @param {number} tiyn
 */
export function amountWords(tiyn) {
  if (!Number.isSafeInteger(tiyn) || tiyn < 0) throw new Error('Сумма вне допустимого диапазона')
  const tenge = Math.floor(tiyn / 100)
  const cents = String(tiyn % 100).padStart(2, '0')
  const words = numberWords(tenge)
  return `${words[0]?.toUpperCase()}${words.slice(1)} тенге ${cents} тиын`
}
