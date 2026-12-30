// @ts-check

/**
 * Буквы имени вместо фото: «Вячеслав Чернопятов» → «ВЧ» — первые буквы двух первых слов.
 * @param {string} name
 */
export function initials(name) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('')
}
