// Курсы для строки-фильтра на странице «Отзывы»: только те, у которых есть отзывы, по числу
// отзывов (больше — левее), при равенстве — по алфавиту.

/**
 * @param {{ course: { slug: string; title: string } | null }[]} reviews
 * @returns {{ slug: string; title: string; count: number }[]}
 */
export function reviewCourses(reviews) {
  /** @type {Map<string, { slug: string; title: string; count: number }>} */
  const found = new Map()
  for (const review of reviews) {
    if (!review.course) continue
    const known = found.get(review.course.slug)
    if (known) known.count += 1
    else found.set(review.course.slug, { ...review.course, count: 1 })
  }
  return [...found.values()].sort(
    (a, b) => b.count - a.count || a.title.localeCompare(b.title, 'ru'),
  )
}
