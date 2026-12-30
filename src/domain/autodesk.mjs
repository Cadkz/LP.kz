/**
 * Курс по программе Autodesk? (владелец 18.12.2026: у курсов Autodesk на странице курса спереди
 * свидетельство Autodesk, у остальных — только сертификат центра.) Смотрим название курса и
 * программы (ПО) курса. Слова — продукты Autodesk, которым учит центр; nanoCAD, ЛИРА, SCAD, 1С,
 * сметы и прочее сюда не попадают.
 */
const PRODUCTS = [
  'autodesk',
  'autocad',
  'revit',
  'civil 3d',
  'navisworks',
  '3ds max',
  '3dsmax',
  'advance steel',
  'inventor',
  'fusion',
  'dynamo',
  'infraworks',
  'robot structural',
  'plant 3d',
  'recap',
  'formit',
  'maya',
  'vault',
  'автокад',
  'ревит',
]

/** Слово-продукт целиком (AutoCAD, но не «nanoCAD»; Maya, но не «майя» внутри другого слова). */
function hasProduct(text) {
  const lower = ` ${String(text ?? '').toLowerCase()} `
  return PRODUCTS.some((word) => {
    const at = lower.indexOf(word)
    if (at < 0) return false
    const before = lower[at - 1] ?? ' '
    const after = lower[at + word.length] ?? ' '
    return !/[\p{L}\p{N}]/u.test(before) && !/[\p{L}]/u.test(after)
  })
}

/** Чужая программа поверх Revit или 3ds Max: сертификат Autodesk за такой курс не обещаем. */
const OTHER = /magicad|^(?:(?:онлайн )?курс )?[«"]?unreal/iu

/** @param {string} title название курса @param {string[]} software названия программ курса */
export function isAutodeskCourse(title, software = []) {
  if (OTHER.test(title.trim())) return false
  return [title, ...software].some(hasProduct)
}
