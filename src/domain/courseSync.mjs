// @ts-check
/**
 * Курсы сайта по таблице «Расписание курсов» (перенесено из cad.kz): ключ курса по номеру
 * программы l-p.kz, цена курса по таблице, адрес нового курса латиницей. Запуски —
 * src/domain/launchSync.mjs. Чистые функции без базы и сети.
 */
import { upcoming } from './courseSchedule.mjs'

/** @typedef {import('./courseSchedule.mjs').CourseProgram} CourseProgram */
/** @typedef {import('./courseSchedule.mjs').CourseGroup} CourseGroup */

/** Номер программы на l-p.kz из ссылки «Программа курса»: detail.php?ID=2934 → «2934». */
export function lpId(/** @type {string} */ link) {
  return /[?&]ID=(\d+)/i.exec(link)?.[1] ?? null
}

/** Ключ курса (поле «Уникальный ключ переноса»): «lp-course-2934» — номер на старом l-p.kz. */
export function lpKey(/** @type {string} */ id) {
  return `lp-course-${id}`
}

/** Номер программы l-p.kz из ключа курса; не наш ключ — null. */
export function lpIdFromKey(/** @type {string | null | undefined} */ key) {
  return /^lp-course-(\d+)$/.exec(key ?? '')?.[1] ?? null
}

/**
 * Курс ещё актуален: есть неотменённый запуск, который не закончился (или ещё не начался).
 * Курсы только с прошедшими и отменёнными запусками сайт сам не заводит.
 * @param {CourseGroup[]} groups
 * @param {string} today ГГГГ-ММ-ДД
 */
export function isAlive(groups, today) {
  return groups.some((group) => group.status !== 'cancelled' && (group.end || group.start) >= today)
}

/**
 * Цена курса по таблице: ближайшего запуска с открытым набором, иначе — цена программы.
 * @param {CourseProgram[]} own все программы таблицы, сопоставленные с курсом
 * @param {string} today
 */
export function tablePrice(own, today) {
  const next = upcoming(
    own.flatMap((program) => program.groups),
    today,
  ).find((group) => group.price)
  return next?.price ?? own.find((program) => program.price)?.price ?? null
}

const LATIN = {
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'g',
  д: 'd',
  е: 'e',
  ё: 'e',
  ж: 'zh',
  з: 'z',
  и: 'i',
  й: 'y',
  к: 'k',
  л: 'l',
  м: 'm',
  н: 'n',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  у: 'u',
  ф: 'f',
  х: 'h',
  ц: 'c',
  ч: 'ch',
  ш: 'sh',
  щ: 'sch',
  ъ: '',
  ы: 'y',
  ь: '',
  э: 'e',
  ю: 'yu',
  я: 'ya',
  ә: 'a',
  ғ: 'g',
  қ: 'k',
  ң: 'n',
  ө: 'o',
  ұ: 'u',
  ү: 'u',
  һ: 'h',
  і: 'i',
}

/** Служебные слова, которые в адрес курса не идут. */
const SLUG_NOISE = /^(онлайн|курс|online|для|по|в|и|с|на)$/

/**
 * Адрес нового курса латиницей: «Онлайн курс «AutoCAD. Основы работы»» → «autocad-osnovy-raboty».
 * Не длиннее 60 знаков, по целым словам.
 * @param {string} title
 */
export function courseSlug(title) {
  const words = title
    .toLowerCase()
    .split(/[^a-zа-яёәғқңөұүһі0-9]+/)
    .filter((word) => word && !SLUG_NOISE.test(word))
    .map((word) =>
      [...word].map((ch) => LATIN[/** @type {keyof typeof LATIN} */ (ch)] ?? ch).join(''),
    )
    .filter(Boolean)
  let slug = ''
  for (const word of words) {
    const next = slug ? `${slug}-${word}` : word
    if (next.length > 60) break
    slug = next
  }
  return slug || 'kurs'
}
