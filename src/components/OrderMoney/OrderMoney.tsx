'use client'

import { useDocumentInfo } from '@payloadcms/ui'
import { useCallback, useEffect, useRef, useState } from 'react'
import { adminCall } from '@/lib/adminCall'
import { ORDER_CHANGED, orderChanged } from '@/lib/orderChanged'
import type { OrderMoneyView } from '@/lib/orderMoney/view'
import { AdminButton } from '../AdminButton/AdminButton'
import { OrderMoneyClose } from '../OrderMoneyClose/OrderMoneyClose'
import { OrderMoneyForm } from '../OrderMoneyForm/OrderMoneyForm'
import { OrderMoneyHistory } from '../OrderMoneyHistory/OrderMoneyHistory'
import { OrderMoneySums } from '../OrderMoneySums/OrderMoneySums'
import { OrderRefund } from '../OrderRefund/OrderRefund'
import styles from './OrderMoney.module.css'

const URL = '/api/admin/order-money'

type Reply = { money: OrderMoneyView; message?: string }
export type RunAction = (action: string, data?: Record<string, unknown>) => Promise<boolean>

/**
 * Блок «Оплата» вверху карточки заказа (админка, 15.12.2026): сколько всего, оплачено и осталось,
 * кнопка «Оплата получена», возврат, история, бонусы, «Заказ не состоялся». Цифры — с сервера:
 * после каждого действия он возвращает их заново.
 */
export function OrderMoney() {
  const { id } = useDocumentInfo()
  const [money, setMoney] = useState<OrderMoneyView | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ text: string; failed: boolean } | null>(null)
  const [open, setOpen] = useState<'mark' | 'close' | 'refund' | 'bank' | null>(null)
  // Второй клик успевает раньше, чем кнопка погаснет: состояние React обновляется не сразу.
  const running = useRef(false)

  const load = useCallback(async () => {
    const reply = await adminCall<Reply>(URL, { action: 'view', orderId: Number(id) })
    setMoney(reply.money)
  }, [id])

  useEffect(() => {
    if (!id) return
    const refresh = () =>
      load().catch((error: Error) => setMessage({ text: error.message, failed: true }))
    refresh()
    window.addEventListener(ORDER_CHANGED, refresh)
    return () => window.removeEventListener(ORDER_CHANGED, refresh)
  }, [id, load])

  const run: RunAction = async (action, data = {}) => {
    if (running.current) return false
    running.current = true
    setBusy(true)
    setMessage(null)
    try {
      const reply = await adminCall<Reply>(URL, { ...data, action, orderId: Number(id) })
      setMoney(reply.money)
      setMessage({ text: reply.message ?? 'Готово.', failed: false })
      setOpen(null)
      orderChanged()
      return true
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : 'Не получилось.', failed: true })
      // Заказ мог измениться у другого сотрудника — показываем свежие цифры.
      await load().catch(() => undefined)
      return false
    } finally {
      running.current = false
      setBusy(false)
    }
  }

  if (!id) return null
  if (!money)
    return (
      <p className={message?.failed ? styles.error : styles.note}>
        {message?.text ?? 'Загружаю оплату…'}
      </p>
    )
  if (money.state === 'none') return null
  return (
    <section className={styles.box} aria-label="Оплата заказа">
      <OrderMoneySums money={money} />
      {money.allowed && !open && (
        <div className={styles.actions}>
          {!money.blocked && (
            <AdminButton onClick={() => setOpen('mark')} disabled={busy}>
              {money.received > 0 ? 'Доплата получена' : 'Оплата получена'}
            </AdminButton>
          )}
          {money.refund.methods.length > 0 && (
            <AdminButton secondary onClick={() => setOpen('refund')} disabled={busy}>
              Вернули деньги
            </AdminButton>
          )}
          {money.refund.card && (
            <AdminButton secondary onClick={() => setOpen('bank')} disabled={busy}>
              Проверить возврат в банке
            </AdminButton>
          )}
          {money.canClose && (
            <AdminButton secondary onClick={() => setOpen('close')} disabled={busy}>
              Заказ не состоялся
            </AdminButton>
          )}
          {money.closed && (
            <AdminButton secondary onClick={() => run('reopen')} disabled={busy}>
              Вернуть заказ в работу
            </AdminButton>
          )}
        </div>
      )}
      {open === 'mark' && (
        <OrderMoneyForm
          key={money.received}
          money={money}
          busy={busy}
          run={run}
          onClose={() => setOpen(null)}
        />
      )}
      {(open === 'refund' || open === 'bank') && (
        <OrderRefund
          key={`${open}-${money.received}`}
          money={money}
          bank={open === 'bank'}
          busy={busy}
          run={run}
          onClose={() => setOpen(null)}
        />
      )}
      {open === 'close' && (
        <OrderMoneyClose
          hints={money.refund.hints}
          busy={busy}
          run={run}
          onClose={() => setOpen(null)}
        />
      )}
      {message && (
        <p
          className={message.failed ? styles.error : styles.ok}
          role={message.failed ? 'alert' : 'status'}
        >
          {message.text}
        </p>
      )}
      <OrderMoneyHistory money={money} busy={busy} run={run} />
      {!money.allowed && (
        <p className={styles.note}>
          {money.admin
            ? 'Чтобы отмечать оплату, поставьте себе или менеджеру галочку «Может отмечать оплату заказов»: «Настройки и связи» → «Сотрудники».'
            : 'Отмечать оплату могут только назначенные сотрудники. Попросите администратора дать вам это право.'}
        </p>
      )}
    </section>
  )
}
