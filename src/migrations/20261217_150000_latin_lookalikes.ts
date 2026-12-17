import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * Латинские буквы внутри русских слов (проверка 17.12.2026): у курса Advance Steel и в резюме Алексея
 * Чечулина, перенесённых со старого сайта, «Вeдeниe» набрано пополам с латиницей. Глазу не видно,
 * но поиск на сайте, Google и Яндекс таких слов не находят. Меняются только буквы-двойники в
 * словах, где есть кириллица; Advance Steel, BIM и другие латинские слова остаются.
 */
const TWINS: Record<string, string> = {
  A: 'А',
  B: 'В',
  C: 'С',
  E: 'Е',
  H: 'Н',
  K: 'К',
  M: 'М',
  O: 'О',
  P: 'Р',
  T: 'Т',
  X: 'Х',
  Y: 'У',
  a: 'а',
  c: 'с',
  e: 'е',
  k: 'к',
  o: 'о',
  p: 'р',
  x: 'х',
  y: 'у',
  ë: 'ё',
}
/** Слова целиком из двойников: предлоги и «КМ» — марка чертежей. */
const WHOLE = new Set(['c', 'C', 'o', 'O', 'y', 'Y', 'a', 'A', 'KM'])

/** Адреса ссылок и почты не трогаем: в них латиница настоящая. */
const ADDRESS = /(\]\([^)]*\)|https?:\/\/\S+|\S+@\S+)/

const fix = (text: string) =>
  text
    .split(ADDRESS)
    .map((part, index) => (index % 2 ? part : fixWords(part)))
    .join('')

function fixWords(text: string) {
  return text.replace(/[A-Za-zËëА-Яа-яЁё]+/g, (word) => {
    const twins = [...word].every((letter) => letter in TWINS || /[А-Яа-яЁё]/.test(letter))
    if (!twins || !(WHOLE.has(word) || /[А-Яа-яЁё]/.test(word))) return word
    return [...word].map((letter) => TWINS[letter] ?? letter).join('')
  })
}

export async function up({ db }: MigrateUpArgs): Promise<void> {
  const courses = await db.execute(sql`
    select l.id, l.description as text from courses_locales l join courses c on c.id = l._parent_id
    where c.slug = 'autodesk-advance-steel-bazovyy' and l._locale = 'ru' and l.description is not null`)
  for (const row of courses.rows)
    await db.execute(
      sql`update courses_locales set description = ${fix(String(row.text))} where id = ${row.id}`,
    )
  const trainers = await db.execute(sql`
    select l.id, l.resume as text from trainers_locales l join trainers t on t.id = l._parent_id
    where t.slug = 'chechulin-aleksey' and l._locale = 'ru' and l.resume is not null`)
  for (const row of trainers.rows)
    await db.execute(
      sql`update trainers_locales set resume = ${fix(String(row.text))} where id = ${row.id}`,
    )
}

/** Вид текста не менялся — возвращать нечего. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
