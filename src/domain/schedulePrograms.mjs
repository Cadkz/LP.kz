// @ts-check
// Выбор программы над расписанием списком (аудит навигации 14.12.2026): 70+ групп подряд, и
// человеку, которому нужен Revit, приходилось листать всё. Программы — те, у которых есть группы,
// куда можно записаться, в порядке из админки. Проверяет tests/schedulePrograms.test.mjs.

/**
 * @template {{ state: string, courseId: number | null }} T
 * @param {T[]} launches запуски по дате старта
 * @param {Map<number, number[]>} courseSoftware программы (ID) каждого курса
 * @param {{ id: number, slug: string, title: string }[]} software программы в порядке админки
 * @param {unknown} param ?program= из адреса
 * @returns {{
 *   programs: { slug: string, title: string, count: number }[],
 *   selected: string | null,
 *   launches: T[],
 * }}
 */
export function schedulePrograms(launches, courseSoftware, software, param) {
  /** @param {T} launch */
  const programsOf = (launch) =>
    launch.courseId === null ? [] : (courseSoftware.get(launch.courseId) ?? [])
  /** @type {Map<number, number>} */
  const counts = new Map()
  for (const launch of launches) {
    if (launch.state === 'running') continue
    for (const id of programsOf(launch)) counts.set(id, (counts.get(id) ?? 0) + 1)
  }
  const programs = software.flatMap((s) => {
    const count = counts.get(s.id)
    return count ? [{ slug: s.slug, title: s.title, count }] : []
  })
  const program = software.find((s) => s.slug === param && counts.has(s.id))
  if (!program) return { programs, selected: null, launches }
  return {
    programs,
    selected: program.slug,
    launches: launches.filter((launch) => programsOf(launch).includes(program.id)),
  }
}
