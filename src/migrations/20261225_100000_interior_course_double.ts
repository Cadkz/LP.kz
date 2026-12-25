import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'

/**
 * «Revit Architecture – Дизайн Интерьера» и «Revit. Дизайн интерьера» — один курс (владелец,
 * 25.12.2026): программы совпадают, кроме последнего пункта. Остаётся курс Поваляева, второй снят с
 * публикации (не удалён), его адреса — новый и со старого сайта — ведут на оставшийся. Как у прежних
 * двойников (20261222_080000_course_doubles). Нет одного из пары — ничего не делаем.
 */
const HIDE = 'autodesk-revit-architecture-dizayn-interera'
const KEEP = 'autodesk-revit-dizayn-interera'

export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  const own = { req, overrideAccess: true, depth: 0 } as const
  const bySlug = async (slug: string) =>
    (
      await payload.find({
        collection: 'courses',
        where: { and: [{ slug: { equals: slug } }, { status: { equals: 'published' } }] },
        limit: 1,
        select: { legacyUrl: true },
        ...own,
      })
    ).docs[0]
  const from = await bySlug(HIDE)
  const to = await bySlug(KEEP)
  if (!from || !to) return
  // Отзывов и тренеров у снятого курса на 25.12.2026 нет; появились — переходят вместе с ним.
  await payload.update({
    collection: 'reviews',
    where: { course: { equals: from.id } },
    data: { course: to.id },
    ...own,
  })
  await payload.update({ collection: 'courses', id: from.id, data: { status: 'draft' }, ...own })
  for (const address of [`/courses/${HIDE}`, from.legacyUrl])
    if (address)
      await payload.create({
        collection: 'redirects',
        data: { from: address, to: `/courses/${KEEP}` },
        ...own,
      })
}

/** Вернуть страницу можно в админке: «Активность: Да» и удалить перенаправление. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
