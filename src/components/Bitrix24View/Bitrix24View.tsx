import type { AdminViewServerProps, Payload } from 'payload'
import { KIND_LABELS } from '@/domain/courseRequest.mjs'
import { DELIVERY_LABELS, loadBitrix24Status } from '@/lib/bitrix24Run'
import { formatDateTime } from '@/lib/format'
import { AdminAction } from '../AdminAction/AdminAction'
import { AdminPage, adminPageStyles as styles } from '../AdminPage/AdminPage'
import { AdminTable } from '../AdminTable/AdminTable'
import { OrdersTable } from '../OrdersTable/OrdersTable'

const STEP_LABELS: Record<string, string> = {
  pending: 'ждёт',
  sent: 'сделано',
  failed: 'ошибка, повторю',
  off: 'не настроено',
}

const SUB_LABELS: Record<string, string> = {
  waiting: 'Ждёт открытия записи',
  opened: 'Запись открылась',
  cancelled: 'Отменена',
}

const idOf = (value: unknown) =>
  value && typeof value === 'object' && 'id' in value ? (value as { id: number }).id : value

async function loadLists(payload: Payload) {
  const [requests, deliveries, subscriptions] = await Promise.all([
    payload.find({
      collection: 'course-requests',
      sort: '-createdAt',
      limit: 20,
      depth: 0,
      overrideAccess: true,
    }),
    payload.find({
      collection: 'crm-deliveries',
      sort: '-createdAt',
      limit: 40,
      depth: 0,
      overrideAccess: true,
    }),
    payload.find({
      collection: 'course-subscriptions',
      where: { status: { not_equals: 'cancelled' } },
      sort: '-createdAt',
      limit: 30,
      depth: 1,
      overrideAccess: true,
    }),
  ])
  return { requests, deliveries, subscriptions }
}

/**
 * «Битрикс24 и заявки» в админке: подключён ли Битрикс24 и почта сайта, кнопки проверки,
 * последние заявки с их состоянием передачи и подписки резерва на открытие записи.
 */
export async function Bitrix24View(props: AdminViewServerProps) {
  const isAdmin = props.initPageResult.req.user?.role === 'admin'
  return (
    <AdminPage {...props} title="Битрикс24 и заявки">
      {async ({ payload }) => {
        const [status, lists] = await Promise.all([loadBitrix24Status(payload), loadLists(payload)])
        const byRequest = new Map(lists.deliveries.docs.map((d) => [idOf(d.request), d]))
        const leadUrl = (id: string) =>
          status.host ? `https://${status.host}/crm/lead/details/${id}/` : null
        return (
          <>
            <p className={styles.lead}>
              Заказы (кнопка «Записаться» → оформление заказа) уходят в Битрикс24 сделкой, заявки
              («Записаться в резерв», «Корпоративный запуск», «Задать вопрос») — лидом. Если
              Битрикс24 не ответил, заявка ждёт в очереди и досылается с каждой новой заявкой или
              кнопкой «Дослать отложенные». Резерв ещё и подписывает человека на письмо: когда у
              курса откроется запись, сайт отправит ему письмо и поставит менеджеру дело в лиде.
            </p>
            <ul className={styles.facts}>
              <li>
                Битрикс24:{' '}
                {status.connected
                  ? `подключён, портал ${status.host}`
                  : 'не подключён — заявки сохраняются только на сайте'}
              </li>
              {status.connected && status.test && <li>Лиды приходят с пометкой «ТЕСТ сайта»</li>}
              {status.responsibleId && (
                <li>Ответственный в Битрикс24: ID {status.responsibleId}</li>
              )}
              <li>
                Почта сайта:{' '}
                {status.mail
                  ? `настроена, от ${status.mail.from}`
                  : 'не настроена — письма не уходят'}
              </li>
              {status.queue.map((row) => (
                <li key={row.state}>
                  {row.label}: {row.count}
                </li>
              ))}
            </ul>
            {isAdmin && (
              <>
                <AdminAction
                  url="/api/admin/bitrix24"
                  action="check"
                  label="Проверить связь"
                  busyLabel="Проверяю…"
                />
                <AdminAction
                  url="/api/admin/bitrix24"
                  action="testLead"
                  label="Отправить тестовый лид"
                  busyLabel="Отправляю…"
                />
                <AdminAction
                  url="/api/admin/bitrix24"
                  action="testDeal"
                  label="Отправить тестовую сделку"
                  busyLabel="Отправляю…"
                />
                <AdminAction
                  url="/api/admin/bitrix24"
                  action="testMail"
                  label="Отправить тестовое письмо"
                  busyLabel="Отправляю письмо…"
                />
                <AdminAction
                  url="/api/admin/bitrix24"
                  action="retry"
                  label="Дослать отложенные"
                  busyLabel="Досылаю…"
                />
                <AdminAction
                  url="/api/admin/bitrix24"
                  action="fields"
                  label="Поля лида портала"
                  busyLabel="Читаю поля…"
                />
                <AdminAction
                  url="/api/admin/bitrix24"
                  action="stages"
                  label="Стадии сделок"
                  busyLabel="Читаю стадии…"
                />
              </>
            )}
            <AdminAction
              url="/api/admin/bitrix24"
              action="openings"
              label="Проверить открытие записи"
              busyLabel="Проверяю подписки…"
            />
            <OrdersTable payload={payload} host={status.host} />
            <AdminTable
              id="requests-last"
              title={`Последние заявки: ${lists.requests.totalDocs}`}
              head={['Номер', 'Когда', 'Что', 'Курс', 'Имя', 'Телефон', 'Битрикс24']}
              rows={lists.requests.docs.map((doc) => {
                const delivery = byRequest.get(doc.id)
                const url = delivery?.externalId ? leadUrl(delivery.externalId) : null
                const state = delivery ? (DELIVERY_LABELS[delivery.state] ?? delivery.state) : '—'
                return [
                  <a key="n" href={`/admin/collections/course-requests/${doc.id}`}>
                    {doc.number}
                  </a>,
                  formatDateTime(doc.createdAt),
                  KIND_LABELS[doc.kind],
                  doc.courseTitle ?? '—',
                  doc.contactName,
                  doc.contactPhone,
                  url ? (
                    <a key="b" href={url} target="_blank" rel="noreferrer">
                      Лид №{delivery?.externalId}
                    </a>
                  ) : (
                    `${state}${delivery?.lastError ? `: ${delivery.lastError}` : ''}`
                  ),
                ]
              })}
              empty="Заявок с сайта пока нет."
            />
            <AdminTable
              id="subscriptions"
              title={`Резерв: подписки на открытие записи: ${lists.subscriptions.totalDocs}`}
              note="Проверка — каждую ночь после чтения таблицы, после правки запуска в админке и кнопкой «Проверить открытие записи»."
              head={['Почта', 'Курс', 'Статус', 'Письмо', 'Дело менеджеру', 'Ошибка']}
              rows={lists.subscriptions.docs.map((doc) => {
                const course = doc.course && typeof doc.course === 'object' ? doc.course : null
                return [
                  <a key="e" href={`/admin/collections/course-subscriptions/${doc.id}`}>
                    {doc.email}
                  </a>,
                  course?.title ?? '—',
                  SUB_LABELS[doc.status] ?? doc.status,
                  doc.mail ? (STEP_LABELS[doc.mail] ?? doc.mail) : '—',
                  doc.task ? (STEP_LABELS[doc.task] ?? doc.task) : '—',
                  doc.lastError ?? '—',
                ]
              })}
              empty="Никто не записан в резерв."
            />
          </>
        )
      }}
    </AdminPage>
  )
}
