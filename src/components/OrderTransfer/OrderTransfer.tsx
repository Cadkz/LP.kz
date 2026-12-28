'use client'

import { useEffect, useId, useState } from 'react'
import { REASON_MAX } from '@/domain/orderMoney.mjs'
import { adminCall } from '@/lib/adminCall'
import type { OrderCourseView } from '@/lib/changes/orderView'
import type { TransferOption } from '@/lib/changes/transfer'
import { formatKzt } from '@/lib/format'
import { AdminButton } from '../AdminButton/AdminButton'
import styles from '../OrderMoney/OrderMoney.module.css'
import { SeatPick } from '../SeatPick/SeatPick'

type Props = {
  orderId: number
  course: OrderCourseView
  busy: boolean
  onMove: (data: Record<string, unknown>) => void
  onClose: () => void
}

/**
 * «Перевести в другую группу» (№ 41): новая группа, кого переводим и причина. Одно нажатие меняет заказ,
 * места в обеих группах, кабинет и напоминания; деньги не трогает.
 */
export function OrderTransfer({ orderId, course, busy, onMove, onClose }: Props) {
  const id = useId()
  const [key] = useState(() => crypto.randomUUID())
  const [options, setOptions] = useState<TransferOption[] | null>(null)
  const [error, setError] = useState('')
  const [to, setTo] = useState('')
  const [seats, setSeats] = useState(course.seats.map((seat) => seat.key))
  const [reason, setReason] = useState('')

  useEffect(() => {
    adminCall<{ options: TransferOption[] }>('/api/admin/changes', {
      action: 'options',
      id: orderId,
      itemId: course.id,
    })
      .then((reply) => setOptions(reply.options))
      .catch((failure: Error) => setError(failure.message))
  }, [orderId, course.id])

  if (error) return <p className={styles.error}>{error}</p>
  if (!options) return <p className={styles.note}>Загружаю группы…</p>
  const target = options.find((option) => option.id === Number(to))
  const list = (same: boolean) =>
    options
      .filter((option) => option.same === same)
      .map((option) => (
        <option key={option.id} value={option.id}>
          {option.label}
        </option>
      ))
  return (
    <div className={styles.form}>
      <label className={styles.field} htmlFor={id}>
        Новая группа
        <select id={id} value={to} onChange={(event) => setTo(event.target.value)}>
          <option value="">Выберите группу</option>
          <optgroup label="Этот же курс">{list(true)}</optgroup>
          <optgroup label="Другие курсы">{list(false)}</optgroup>
        </select>
      </label>
      {course.seats.length > 1 && (
        <SeatPick legend="Кого переводим" seats={course.seats} value={seats} onChange={setSeats} />
      )}
      {target && !target.same && (
        <p className={styles.note}>Это другой курс: название в заказе тоже поменяется.</p>
      )}
      {target?.price && course.price && target.price !== course.price ? (
        <p className={styles.note}>
          Место в новой группе стоит {formatKzt(target.price)}, в заказе остаётся{' '}
          {formatKzt(course.price)}. Сайт разницу не требует и не возвращает.
        </p>
      ) : null}
      <label className={styles.field}>
        Причина (видят только сотрудники)
        <input
          value={reason}
          maxLength={REASON_MAX}
          placeholder="Например: не может по вечерам"
          onChange={(event) => setReason(event.target.value)}
        />
      </label>
      <p className={styles.note}>
        Поменяются заказ, места в обеих группах, личный кабинет, напоминания и срок доплаты. Оплата
        останется. Письмо клиенту появится ниже — отправите сами.
      </p>
      <div className={styles.actions}>
        <AdminButton
          disabled={busy || !to || !seats.length}
          onClick={() =>
            onMove({ key, itemId: course.id, from: course.launch, to: Number(to), seats, reason })
          }
        >
          {busy ? 'Перевожу…' : 'Перевести'}
        </AdminButton>
        <AdminButton secondary disabled={busy} onClick={onClose}>
          Отмена
        </AdminButton>
      </div>
    </div>
  )
}
