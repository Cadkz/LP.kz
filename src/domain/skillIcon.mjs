// @ts-check
// Значок к пункту «Чему научитесь» (замечание владельца 25.12.2026: зелёные галочки «выглядят
// устаревше»). Значок говорит, чем человек будет заниматься; в одном курсе значки не повторяются.

/** @typedef {'check' | 'calc' | 'doc' | 'table' | 'settings' | 'picture' | 'share' | 'map' | 'network' | 'money' | 'model' | 'draw' | 'layers' | 'ruler' | 'idea'} SkillIcon */

/** @type {[SkillIcon, RegExp][]} */
const RULES = [
  ['money', /налог|зарплат|отчётност|бухгалт|касс|банк|смет|стоимост|расцен/iu],
  ['table', /спецификац|ведомост|таблиц|экспликац|считать|подсч|объём|отчёт|учёт/iu],
  ['calc', /рассчит|расчёт|вычисл|нагруз|анализ|армир/iu],
  ['doc', /чертеж|чертёж|лист|документ|оформл|печат|маркир|подпис|выпуска/iu],
  ['picture', /визуализ|рендер|изображен|материал|освещен|презентац/iu],
  ['share', /совместн|обмен|импорт|экспорт|переда|связ|смежн|коллиз|групп/iu],
  ['map', /рельеф|трасс|съём|карт|участ|местност|дорог|геолог|скважин|месторожд/iu],
  ['network', /труб|вентил|отоплен|водоснаб|канализ|сет[ьи]|кабел|электр|щит|систем/iu],
  ['settings', /настра|шаблон|параметр|управля|семейств|блок/iu],
  ['check', /провер|сверя|оценив|находи|ошиб/iu],
  ['layers', /слои|слоя|конструкц|этаж|плит|колонн|зонир/iu],
  ['model', /модел|3d|строить|собират|проектир|создават/iu],
  ['draw', /черт|эскиз|редакт|разраб/iu],
]
/** @type {SkillIcon[]} */
const REST = ['model', 'draw', 'layers', 'ruler', 'idea', 'settings', 'doc', 'check']

/**
 * @param {string[]} skills
 * @returns {SkillIcon[]}
 */
export function skillIcons(skills) {
  /** @type {Set<SkillIcon>} */
  const used = new Set()
  return skills.map((skill) => {
    const fits = RULES.flatMap(([icon, rule]) => (rule.test(skill) ? [icon] : []))
    const icon = [...fits, ...REST].find((name) => !used.has(name)) ?? 'idea'
    used.add(icon)
    return icon
  })
}
