// @ts-check
// Чему учит курс внутри одной программы (аудит 28.12.2026, № 18): Civil 3D — это и дороги, и генплан, и
// геодезия. По теме подбираются «Похожий курс уже с датой» и «Похожие курсы»: одной программы мало —
// генеральным планам предлагали дороги, плагинам на C# — BIM-менеджера. Тема выводится из названия,
// поэтому новый курс из таблицы попадает к своим сам. Проверяет tests/programGroup.test.mjs на снимке
// настоящего каталога (tests/data/liveCourses.mjs).

/** @type {readonly [theme: string, match: RegExp][]} */
const THEMES = [
  ['roads', /автомобильн\S* дорог/iu],
  ['railways', /железн\S* дорог/iu],
  ['masterplan', /генплан|генеральн\S* план/iu],
  ['survey', /геодез|геолог|изыскани/iu],
  ['outdoor-networks', /внешн\S* сет|проектирование инженерн\S* сет/iu],
  ['architecture', /архитект|architect|интерьер|(?<![а-я])гап(?![а-я])/iu],
  ['structure', /structur|steel|конструк|металлическ|(?<![а-я])к[мж](?![а-я])/iu],
  [
    'heating-ventilation',
    /(?<![а-я])ов(?![а-я])|вентиляц|отоплен|кондиционир|инженерн\S* раздел/iu,
  ],
  ['water-fire', /(?<![а-я])вк(?![а-я])|пожаротуш|водоснаб|инженерн\S* раздел/iu],
  ['electrical', /электр|слаботоч|(?<![а-я])(?:эом|опс|скс)(?![а-я])/iu],
  ['bim-management', /bim[\s-]*(?:менедж|manager|координ)|совместн\S* работ/iu],
  ['automation', /dynamo|плагин/iu],
  ['families', /семейств/iu],
  ['accounting', /бухгалт/iu],
  ['trade', /торговл/iu],
  ['estimates', /смет/iu],
  ['construction-plan', /организации строительства/iu],
]

/**
 * Темы курса по полному названию; общий курс программы («Civil 3D. Основы») — без тем.
 * @param {string} title
 * @returns {string[]}
 */
export const courseThemes = (title) =>
  THEMES.flatMap(([theme, match]) => (match.test(title) ? [theme] : []))

/** Есть общая тема. @param {string} a @param {string} b полные названия */
export function sharesTheme(a, b) {
  const themes = courseThemes(b)
  return courseThemes(a).some((theme) => themes.includes(theme))
}
