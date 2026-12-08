import type { AdminViewServerProps } from 'payload'
import { astanaToday } from '@/domain/courseSchedule.mjs'
import { courseInterest } from '@/lib/courseStats'
import { AdminPage, adminPageStyles as styles } from '../AdminPage/AdminPage'
import { AdminTable } from '../AdminTable/AdminTable'
import own from './CourseInterestView.module.css'

const PERIODS = [7, 30, 90] as const

/** «12 (34 %)» — сколько и какая доля; больше 100 % (в корзину из расписания) — без доли. */
function share(value: number, of: number) {
  if (!value) return '0'
  if (!of || value > of) return String(value)
  return `${value} (${Math.round((value / of) * 100)} %)`
}

/** День N дней назад по Астане, ГГГГ-ММ-ДД. */
function since(days: number) {
  const today = new Date(`${astanaToday()}T00:00:00Z`)
  today.setUTCDate(today.getUTCDate() - (days - 1))
  return today.toISOString().slice(0, 10)
}

/**
 * «Интерес к курсам» (решение 07.12): по каждому курсу за период — сколько человек открыли
 * страницу, увидели цену (с 08.12; до этого — нажали «Показать цену»), положили в корзину и заказали. Видно, на каком шаге теряем
 * клиентов: смотрят, но не узнают цену — не цепляет страница; узнают, но не берут — дело в цене.
 */
export async function CourseInterestView(props: AdminViewServerProps) {
  const asked = Number(props.searchParams?.days)
  const days = PERIODS.find((value) => value === asked) ?? 30
  return (
    <AdminPage {...props} title="Интерес к курсам">
      {async ({ payload }) => {
        const rows = await courseInterest(payload, since(days))
        const ids = rows.map((row) => row.courseId)
        const { docs } = ids.length
          ? await payload.find({
              collection: 'courses',
              where: { id: { in: ids } },
              pagination: false,
              depth: 0,
              overrideAccess: true,
              select: { title: true },
            })
          : { docs: [] }
        const titles = new Map(docs.map((doc) => [doc.id, doc.title]))
        const sorted = [...rows].sort((a, b) => b.views - a.views || b.adds - a.adds)
        const total = rows.reduce(
          (sum, row) => ({
            views: sum.views + row.views,
            peeks: sum.peeks + row.peeks,
            adds: sum.adds + row.adds,
            orders: sum.orders + row.orders,
          }),
          { views: 0, peeks: 0, adds: 0, orders: 0 },
        )
        return (
          <>
            <p className={styles.lead}>
              Сайт считает по каждому курсу: открыли страницу курса → увидели цену (с 08.12; до
              этого — нажали «Показать цену») → положили в корзину → оформили заказ. Один человек
              считается один раз за посещение; роботы поисковиков не считаются. В скобках у «Увидели
              цену» и «В корзину» — доля от открывших страницу, у «Заказали» — от положивших в
              корзину. В корзину кладут и из расписания, и курсы в резерве и без дат (там цены нет)
              — тогда доли нет.
            </p>
            <p className={own.periods}>
              {PERIODS.map((value) =>
                value === days ? (
                  <strong key={value}>{value} дней</strong>
                ) : (
                  <a key={value} href={`/admin/course-interest?days=${value}`}>
                    {value} дней
                  </a>
                ),
              )}
            </p>
            <ul className={styles.facts}>
              <li>Открыли страницы курсов: {total.views}</li>
              <li>Увидели цену: {share(total.peeks, total.views)}</li>
              <li>В корзину: {share(total.adds, total.views)}</li>
              <li>Заказали: {share(total.orders, total.adds)}</li>
            </ul>
            <AdminTable
              id="course-interest"
              title={`Курсы за ${days} дней: ${sorted.length}`}
              head={['Курс', 'Открыли', 'Увидели цену', 'В корзину', 'Заказали']}
              rows={sorted.map((row) => [
                <a key="c" href={`/admin/collections/courses/${row.courseId}`}>
                  {titles.get(row.courseId) ?? `Курс ${row.courseId}`}
                </a>,
                String(row.views),
                share(row.peeks, row.views),
                share(row.adds, row.views),
                share(row.orders, row.adds),
              ])}
              empty="За этот период данных нет: счётчики начали работать 07.12.2026."
            />
          </>
        )
      }}
    </AdminPage>
  )
}
