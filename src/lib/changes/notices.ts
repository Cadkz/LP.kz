import { type PostgresAdapter, sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import type { NoticeKind } from '@/cms/collections/clientNotices'
import type { ClientNotice } from '../../../payload-types'
import { type MailMessage, mailConfigured, sendMail } from '../mail'

const options = { overrideAccess: true, depth: 0 } as const

/** Отправка могла оборваться вместе с сервером: через столько минут письмо можно отправить ещё раз. */
const STUCK_MIN = 10
/** Писем одновременно: почтовый сервер не любит десятки соединений сразу. */
const PARALLEL = 3

export type Notice = {
  key: string
  kind: NoticeKind
  order: number | null
  launch: number | null
  person: string
  name: string
  email: string | null
  version: string
}

/**
 * Занять письмо: запись с этим ключом заводится один раз. Второе нажатие, второй сотрудник или вторая
 * вкладка получат null и ничего не отправят. Не ушло из-за ошибки — занять можно снова.
 */
async function claim(payload: Payload, notice: Notice, state: 'sending' | 'skipped') {
  const { rows } = await (payload.db as unknown as PostgresAdapter).drizzle.execute(sql`
    insert into client_notices
      (key, kind, state, order_id, launch_id, person, name, email, version, updated_at, created_at)
    values (${notice.key}, ${notice.kind}::enum_client_notices_kind,
      ${state}::enum_client_notices_state, ${notice.order}, ${notice.launch}, ${notice.person},
      ${notice.name}, ${notice.email}, ${notice.version}, now(), now())
    on conflict (key) do update set state = excluded.state, updated_at = now()
      where client_notices.state = 'failed' or (client_notices.state = 'sending'
        and client_notices.updated_at < now() - make_interval(mins => ${STUCK_MIN}))
    returning id`)
  return (rows[0] as { id: number } | undefined)?.id ?? null
}

/** Письмо: занять, отправить, записать итог и сам текст. */
async function deliver(payload: Payload, notice: Notice, letter: MailMessage, by: string) {
  const id = await claim(payload, notice, 'sending')
  if (id === null) return 'repeat' as const
  const sent = await sendMail(letter)
  await payload.update({
    collection: 'client-notices',
    id,
    data: {
      state: sent.ok ? 'sent' : 'failed',
      sentAt: new Date().toISOString(),
      byName: by,
      subject: letter.subject,
      text: letter.text,
    },
    ...options,
  })
  return sent.ok ? ('sent' as const) : ('failed' as const)
}

/** Отправить письма: каждое — своему человеку, чужих адресов в нём не видно. */
export async function deliverAll(
  payload: Payload,
  letters: { notice: Notice; letter: MailMessage }[],
  by: string,
) {
  const results: Awaited<ReturnType<typeof deliver>>[] = []
  for (let i = 0; i < letters.length; i += PARALLEL)
    results.push(
      ...(await Promise.all(
        letters
          .slice(i, i + PARALLEL)
          .map(({ notice, letter }) => deliver(payload, notice, letter, by)),
      )),
    )
  const count = (state: string) => results.filter((result) => result === state).length
  return { sent: count('sent'), failed: count('failed'), repeat: count('repeat') }
}

/** «Сообщили сами»: письма не будет, но видно, что человек знает и кто ему сказал. */
export async function skipAll(payload: Payload, notices: Notice[], by: string) {
  let done = 0
  for (const notice of notices) {
    const id = await claim(payload, notice, 'skipped')
    if (id === null) continue
    await payload.update({
      collection: 'client-notices',
      id,
      data: { byName: by, sentAt: new Date().toISOString(), subject: 'Сообщили сами, без письма' },
      ...options,
    })
    done += 1
  }
  return done
}

/** Итог нажатия словами. */
export function sentText({ sent, failed, repeat }: Awaited<ReturnType<typeof deliverAll>>) {
  if (failed)
    return `Отправлено писем: ${sent}, не ушло: ${failed}. Нажмите ещё раз — повторим только те, что не ушли.`
  if (sent) return `Отправлено писем: ${sent}.`
  return repeat ? 'Эти письма уже отправлены — второй раз не шлём.' : 'Отправлять нечего.'
}

export const mailReady = () => mailConfigured()

export type NoticeState = { state: ClientNotice['state']; text: string }

const LABELS: Record<ClientNotice['state'], string> = {
  sending: 'Отправляется',
  sent: 'Письмо ушло',
  failed: 'Письмо не ушло',
  skipped: 'Сообщили сами',
}

/** «Письмо ушло 28.12.2026 14:05, Антон». */
export const noticeText = (notice: ClientNotice, when: (value: string) => string) =>
  [
    LABELS[notice.state],
    notice.sentAt ? when(notice.sentAt) : null,
    notice.byName ? `(${notice.byName})` : null,
  ]
    .filter(Boolean)
    .join(' ')
