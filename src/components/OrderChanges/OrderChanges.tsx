'use client'

import { useDocumentInfo } from '@payloadcms/ui'
import { useCallback, useEffect, useRef, useState } from 'react'
import { adminCall } from '@/lib/adminCall'
import type { OrderChangesView } from '@/lib/changes/orderView'
import { ORDER_CHANGED, orderChanged } from '@/lib/orderChanged'
import { AdminButton } from '../AdminButton/AdminButton'
import { LetterBox } from '../LetterBox/LetterBox'
import styles from '../OrderMoney/OrderMoney.module.css'
import { OrderTransfer } from '../OrderTransfer/OrderTransfer'

const URL = '/api/admin/changes'
type Reply = { view: OrderChangesView; message?: string }

/**
 * Блок «Группа и письма» в карточке заказа (аудит 28.12.2026, № 40, 41, 43): в какой группе человек,
 * перевод в другую одним действием и готовые письма о переводе и возврате. Письма отправляют кнопкой.
 */
export function OrderChanges() {
  const { id } = useDocumentInfo()
  const orderId = Number(id)
  const [view, setView] = useState<OrderChangesView | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ text: string; failed: boolean } | null>(null)
  const [moving, setMoving] = useState<string | null>(null)
  const running = useRef(false)

  const load = useCallback(
    async (note = '') => {
      const reply = await adminCall<Reply>(URL, { action: 'order', id: orderId, note })
      setView(reply.view)
    },
    [orderId],
  )

  useEffect(() => {
    if (!orderId) return
    const refresh = () =>
      load().catch((error: Error) => setMessage({ text: error.message, failed: true }))
    refresh()
    // Вернули деньги в блоке «Оплата» — здесь появится письмо.
    window.addEventListener(ORDER_CHANGED, refresh)
    return () => window.removeEventListener(ORDER_CHANGED, refresh)
  }, [orderId, load])

  async function run(action: string, data: Record<string, unknown>) {
    if (running.current) return
    running.current = true
    setBusy(true)
    setMessage(null)
    try {
      const reply = await adminCall<Reply>(URL, { ...data, action, id: orderId })
      setView(reply.view)
      setMessage({ text: reply.message ?? 'Готово.', failed: false })
      setMoving(null)
      if (action === 'transfer') orderChanged()
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : 'Не получилось.', failed: true })
      await load().catch(() => undefined)
    } finally {
      running.current = false
      setBusy(false)
    }
  }

  if (!orderId || !view) return message ? <p className={styles.error}>{message.text}</p> : null
  const { courses, refused, history, events, mail, movable } = view
  if (!courses.length && !refused.length && !events.length) return null
  return (
    <section className={styles.box} aria-label="Группа и письма">
      <h3 className={styles.title}>Группа</h3>
      <ul className={styles.history}>
        {courses.map((course) => (
          <li key={course.id} className={styles.line}>
            <p>
              {course.title}: {course.when}
              {course.seats.length > 1 ? `, мест: ${course.seats.length}` : ''}
            </p>
            {movable &&
              (moving === course.id ? (
                <OrderTransfer
                  orderId={orderId}
                  course={course}
                  busy={busy}
                  onMove={(data) => run('transfer', data)}
                  onClose={() => setMoving(null)}
                />
              ) : (
                <AdminButton secondary disabled={busy} onClick={() => setMoving(course.id)}>
                  Перевести в другую группу
                </AdminButton>
              ))}
          </li>
        ))}
        {refused.map((text) => (
          <li key={text} className={styles.line}>
            <p className={styles.note}>{text}</p>
          </li>
        ))}
      </ul>
      {history.length > 0 && (
        <details>
          <summary>Переводы: {history.length}</summary>
          {history.map((text) => (
            <p key={text} className={styles.note}>
              {text}
            </p>
          ))}
        </details>
      )}
      {message && (
        <p
          className={message.failed ? styles.error : styles.ok}
          role={message.failed ? 'alert' : 'status'}
        >
          {message.text}
        </p>
      )}
      {events.length > 0 && <h3 className={styles.title}>Письма о переменах</h3>}
      {events.map((event) => (
        <div key={event.key} className={styles.line}>
          <p>{event.title}</p>
          {event.blocked ? (
            <p className={styles.error}>{event.blocked}</p>
          ) : (
            <LetterBox
              people={event.people}
              letters={event.letters}
              mail={mail}
              busy={busy}
              onNote={(note) => load(note).catch(() => undefined)}
              onSend={(keys, note) => run('order-tell', { event: event.key, keys, note })}
              onSkip={(keys) => run('order-tell', { event: event.key, keys, skip: true })}
            />
          )}
        </div>
      ))}
    </section>
  )
}
