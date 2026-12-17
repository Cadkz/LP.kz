// @ts-check

/**
 * Имя для карточек и строк: «Габидулин Вилен Ринатович» → «Вилен Габидулин» (в админке — «Фамилия Имя
 * Отчество»).
 * @param {string} title
 */
export function trainerName(title) {
  const words = title.trim().split(/\s+/)
  return words.length >= 2 ? `${words[1]} ${words[0]}` : title
}
