import type { AdminViewServerProps } from 'payload'
import { shortCourseTitle } from '@/domain/courseTitle.mjs'
import { untoldLaunches, untoldOrders } from '@/lib/changes/pending'
import { AdminPage, adminPageStyles as styles } from '../AdminPage/AdminPage'
import { LaunchLetters } from '../LaunchLetters/LaunchLetters'

/**
 * «Письма о переменах» (аудит 28.12.2026, № 40): все группы и заказы, о которых людям ещё не сообщили.
 * Даты меняет и ночное чтение Google-таблицы — здесь это видно, не открывая каждую группу. Страница
 * открыта и менеджеру: карточек групп у него нет.
 */
export function LettersView(props: AdminViewServerProps) {
  return (
    <AdminPage {...props} title="Письма о переменах" manager>
      {({ payload }) => <Letters payload={payload} />}
    </AdminPage>
  )
}

type Payload = AdminViewServerProps['initPageResult']['req']['payload']

async function Letters({ payload }: { payload: Payload }) {
  const [launches, orders] = await Promise.all([untoldLaunches(payload), untoldOrders(payload)])
  const courses = await payload.find({
    collection: 'courses',
    where: {
      id: {
        in: launches.map(({ launch }) =>
          launch.course && typeof launch.course === 'object' ? launch.course.id : launch.course,
        ),
      },
    },
    pagination: false,
    depth: 0,
    overrideAccess: true,
    select: { title: true, shortTitle: true },
  })
  const titleOf = (id: unknown) => {
    const course = courses.docs.find((doc) => doc.id === id)
    return course ? shortCourseTitle(course.title, course.shortTitle) : null
  }
  return (
    <>
      <p>
        Письма о переносе, отмене, переводе и возврате сами не уходят. Проверьте текст и отправьте
        кнопкой. Второй раз одному человеку об одном и том же письмо не уйдёт.
      </p>
      {!launches.length && !orders.length && <p>Всем, кого касаются перемены, уже сообщили.</p>}
      {launches.map(({ launch }) => (
        <section key={launch.id} className={styles.section}>
          <h2>
            {titleOf(launch.course) ?? launch.titleInSheet ?? 'Группа'}
            {launch.code ? `, ${launch.code}` : ''}
          </h2>
          <LaunchLetters launch={launch.id} />
        </section>
      ))}
      {orders.length > 0 && (
        <section className={styles.section}>
          <h2>Заказы: перевод или возврат</h2>
          <ul>
            {orders.map(({ order, events }) => (
              <li key={order.id}>
                <a href={`/admin/collections/orders/${order.id}`}>
                  {order.number}, {order.buyer.name}
                </a>
                : {events.map((event) => event.title).join('; ')}
              </li>
            ))}
          </ul>
        </section>
      )}
      <p>
        <a href="/admin/collections/client-notices">Все отправленные письма</a>
      </p>
    </>
  )
}
