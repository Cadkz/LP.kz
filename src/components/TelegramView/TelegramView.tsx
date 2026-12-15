import type { AdminViewServerProps } from 'payload'
import { formatDateTime } from '@/lib/format'
import { loadSalesSettings } from '@/lib/sales/settings'
import { botName, telegramConfigured } from '@/lib/telegram/api'
import { loadChat } from '@/lib/telegram/chat'
import { AdminAction } from '../AdminAction/AdminAction'
import { AdminPage, adminPageStyles as styles } from '../AdminPage/AdminPage'
import { AdminTable } from '../AdminTable/AdminTable'

const API = '/api/admin/telegram'

const EVENTS: Record<string, string> = {
  paid: 'Оплата',
  mismatch: 'Оплату нужно проверить',
  order: 'Новый заказ',
  unpaid: 'Заказ не оплачен',
  request: 'Заявка или программа курса',
  draft: 'Брошенная корзина',
  summary: 'Сводка',
}

const STATES = {
  pending: 'Ждёт отправки',
  sending: 'Отправляется',
  sent: 'Отправлено',
  failed: 'Ошибка, повторю',
  dead: 'Не отправлено',
} as const

/**
 * «Telegram» в админке: подключён ли бот, какая группа, кнопки проверки и последние сообщения.
 */
export async function TelegramView(props: AdminViewServerProps) {
  const isAdmin = props.initPageResult.req.user?.role === 'admin'
  return (
    <AdminPage {...props} title="Telegram">
      {async ({ payload }) => {
        const [{ chat, candidates }, settings, messages] = await Promise.all([
          loadChat(payload),
          loadSalesSettings(payload),
          payload.find({
            collection: 'telegram-messages',
            sort: '-createdAt',
            limit: 30,
            depth: 0,
            overrideAccess: true,
          }),
        ])
        const bot = telegramConfigured() ? await botName() : null
        const named = bot?.ok ? `@${bot.name}` : bot?.error
        return (
          <>
            <p className={styles.lead}>
              Бот сразу пишет в группу об оплате, новом заказе, заявке, скачанной программе и
              брошенной корзине, а в 8:00 присылает сводку. С 22:00 до 8:00 сообщения приходят без
              звука. В сообщениях имена и телефоны клиентов, поэтому в группе должны быть только
              сотрудники.
            </p>
            <ul className={styles.facts}>
              <li>Бот: {named ?? 'не подключён — на Vercel нет TELEGRAM_BOT_TOKEN'}</li>
              <li>Группа: {chat ? chat.title : 'ещё не найдена'}</li>
              <li>Планировщик, последний запуск: {formatDateTime(settings.service.lastTickAt)}</li>
            </ul>
            {isAdmin && (
              <>
                <AdminAction
                  url={API}
                  action="find"
                  label="Найти группу"
                  busyLabel="Ищу… напишите в группе /start"
                />
                {candidates.map((group) => (
                  <AdminAction
                    key={group.id}
                    url={API}
                    action={`chat:${group.id}`}
                    label={`Писать в группу «${group.title}»`}
                    busyLabel="Подключаю…"
                  />
                ))}
                <AdminAction
                  url={API}
                  action="check"
                  label="Отправить проверочное сообщение"
                  busyLabel="Отправляю…"
                />
                <AdminAction
                  url={API}
                  action="summary"
                  label="Прислать сводку сейчас"
                  busyLabel="Собираю…"
                />
                <AdminAction
                  url={API}
                  action="resend"
                  label="Дослать неотправленные"
                  busyLabel="Досылаю…"
                />
              </>
            )}
            <AdminTable
              id="telegram-last"
              title={`Последние сообщения: ${messages.totalDocs}`}
              note="Хранятся 30 дней. Не ушло — сайт повторяет раз в 10 минут в течение суток."
              head={['Когда', 'Что', 'Состояние', 'Ошибка']}
              rows={messages.docs.map((doc) => [
                formatDateTime(doc.createdAt),
                EVENTS[doc.key.split(':')[0] ?? ''] ?? doc.key,
                STATES[doc.state],
                doc.lastError ?? '—',
              ])}
              empty="Сообщений ещё не было."
            />
          </>
        )
      }}
    </AdminPage>
  )
}
