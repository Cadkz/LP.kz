import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'

/**
 * Курсы-двойники (владелец, 22.12.2026, OPEN-QUESTIONS № 34): две страницы без программы сняты с
 * публикации, их адреса ведут на полные. Отзывы и тренеры переходят на полный курс. Нет одного из
 * пары — пропускаем: пустую страницу снимаем, только когда есть куда вести.
 */
const DOUBLES = [
  { empty: 'autodesk-inventor', full: 'autodesk-inventor-2' },
  {
    empty: 'speckurs-revit-proektirovanie-konstrukciy-lep',
    full: 'specialnyy-revit-proektirovanie-konstrukciy-lep',
  },
]

export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  const own = { req, overrideAccess: true, depth: 0 } as const
  const bySlug = async (slug: string) =>
    (
      await payload.find({
        collection: 'courses',
        where: { slug: { equals: slug } },
        limit: 1,
        select: { legacyUrl: true },
        ...own,
      })
    ).docs[0]

  for (const { empty, full } of DOUBLES) {
    const [from, to] = [await bySlug(empty), await bySlug(full)]
    if (!from || !to) continue
    await payload.update({
      collection: 'reviews',
      where: { course: { equals: from.id } },
      data: { course: to.id },
      ...own,
    })
    const { docs: trainers } = await payload.find({
      collection: 'trainers',
      where: { courses: { in: [from.id] } },
      pagination: false,
      select: { courses: true },
      ...own,
    })
    for (const trainer of trainers) {
      const ids = (trainer.courses ?? []).map((item) => (typeof item === 'object' ? item.id : item))
      const courses = [...new Set(ids.map((id) => (id === from.id ? to.id : id)))]
      await payload.update({ collection: 'trainers', id: trainer.id, data: { courses }, ...own })
    }
    await payload.update({
      collection: 'courses',
      id: from.id,
      data: { status: 'draft' },
      ...own,
    })
    const target = `/courses/${full}`
    for (const address of [`/courses/${empty}`, from.legacyUrl]) {
      if (!address) continue
      // Адрес приводится к одному написанию хуком коллекции; повторов в ней быть не может.
      await payload.create({
        collection: 'redirects',
        data: { from: address, to: target },
        ...own,
      })
    }
  }
}

/** Прежние отзывы и тренеры не сохраняются — вернуть страницы можно в админке. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
