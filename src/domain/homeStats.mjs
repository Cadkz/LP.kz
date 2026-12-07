// Цифры центра на главной (арт-дирекшн 08.12.2026): по умолчанию, пока в админке
// «Главная страница» → «Цифры центра» пусто. Числа — от владельца 08.12.2026.

/** Год основания учебного центра. */
export const FOUNDED = 2006

/** Склонение: 1 год, 2 года, 5 лет. */
export function plural(n, one, few, many) {
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return one
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few
  return many
}

/**
 * Четыре цифры по умолчанию: лет работы (считается от 2006 года по текущему году Астаны),
 * выпускники и курсы — как сказал владелец, тренеры — сколько опубликовано на сайте.
 * @param {number} year текущий год
 * @param {number} trainers число опубликованных тренеров
 * @returns {{ value: string, label: string }[]}
 */
export function defaultStats(year, trainers) {
  const years = Math.max(1, year - FOUNDED)
  const stats = [
    { value: `${years} ${plural(years, 'год', 'года', 'лет')}`, label: 'обучаем специалистов' },
    { value: '6 000+', label: 'выпускников' },
    { value: '100+', label: 'курсов в каталоге' },
  ]
  if (trainers > 0) {
    stats.push({
      value: String(trainers),
      label: plural(trainers, 'тренер-практик', 'тренера-практика', 'тренеров-практиков'),
    })
  }
  return stats
}
