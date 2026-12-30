// @ts-check

/** Окончания фамилий, которых не бывает у имён в списке тренеров. */
const SURNAME = /(?:ов|ев|ёв|ин|ын|ян|ский|цкий|ко)(?:а|ая)?$/iu

/**
 * Имя для карточек и строк: «Габидулин Вилен Ринатович» → «Вилен Габидулин» (в админке — «Фамилия Имя
 * Отчество»).
 * @param {string} title
 */
export function trainerName(title) {
  const words = title.trim().split(/\s+/)
  // В админке вписали «Эдуард Караджаян» — порядок уже верный.
  if (words.length === 2 && SURNAME.test(words[1] ?? '') && !SURNAME.test(words[0] ?? ''))
    return words.join(' ')
  return words.length >= 2 ? `${words[1]} ${words[0]}` : title
}

/**
 * Кто ведёт курс, если карточки тренера на сайте нет: «Артемий Долгирев» → «Тренер: Артемий Долгирев»,
 * готовая фраза («Ведёт разработчик MagiCAD») — как есть.
 * @param {string} leader
 */
export const leaderText = (leader) =>
  /^вед[её]т(?![а-яё])/iu.test(leader.trim()) ? leader.trim() : `Тренер: ${leader.trim()}`
