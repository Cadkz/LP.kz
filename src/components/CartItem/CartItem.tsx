import { Minus, Plus, Trash2 } from 'lucide-react'
import Link from 'next/link'
import {
  CART_PATH_TEXT,
  CLOSED_NOTE,
  OWN_GROUP_FROM,
  type PayMode,
  RECORDED_NOTE,
  seatsLimitText,
  splitDue,
} from '@/domain/cart.mjs'
import { astanaToday } from '@/domain/courseSchedule.mjs'
import { lastPayDay, untilText } from '@/domain/invoiceTime.mjs'
import type { CartLine } from '@/lib/cart'
import { formatKzt } from '@/lib/format'
import { LaunchDate, launchLength } from '../LaunchDate/LaunchDate'
import styles from './CartItem.module.css'

type Props = {
  line: CartLine
  seats: number
  mode: PayMode
  error?: string
  onSeats: (seats: number) => void
  onRemove: () => void
  /** Курсов несколько — «Оставить только этот»; один — нет. */
  onKeep?: () => void
}

const seatWord = (n: number) => {
  const last = n % 10
  const tens = n % 100
  if (last === 1 && tens !== 11) return 'место'
  if (last >= 2 && last <= 4 && (tens < 12 || tens > 14)) return 'места'
  return 'мест'
}

/** «5 человек», «2 человека» — у резерва и заявки (аудит 28.12.2026, № 6). */
const personWord = (n: number) => (seatWord(n) === 'места' ? 'человека' : 'человек')

/**
 * Много мест (аудит 28.12.2026, № 8): почему «+» больше не нажимается и что от пяти человек соберём
 * свою группу. Вписанное в корзине не пропадёт — его помнит вкладка.
 */
function SeatsNote({ line, seats }: { line: CartLine; seats: number }) {
  const limit = seats >= line.seatsMax
  if (!limit && seats < OWN_GROUP_FROM) return null
  return (
    <p className={styles.group}>
      {limit && `${seatsLimitText(line)} `}
      От {OWN_GROUP_FROM} человек можно собрать отдельную группу — с датами и программой под вас.{' '}
      <Link href="/companies#request">Узнать об отдельной группе</Link>
    </p>
  )
}

type SumProps = { line: CartLine; seats: number; due: number; rest: number; paid: boolean }

/** Сумма строки: бронь с остатком, полная оплата, цена «на потом» у резерва или «уточнит менеджер». */
function LineSum({ line, seats, due, rest, paid }: SumProps) {
  if (line.price && paid && rest > 0) {
    return (
      <p className={styles.sum}>
        <span className={styles.each}>Бронь</span>
        <span className={styles.total}>{formatKzt(due)}</span>
        <span className={styles.each}>
          остаток {formatKzt(rest)} — {untilText(lastPayDay(line.start, astanaToday()))}
        </span>
      </p>
    )
  }
  if (line.price && paid)
    return (
      <p className={styles.sum}>
        {seats > 1 && (
          <span className={styles.each}>
            {formatKzt(line.price)} × {seats}
          </span>
        )}
        <span className={styles.total}>{formatKzt(due)}</span>
      </p>
    )
  return (
    <p className={styles.sum}>
      <span className={styles.each}>
        {line.price
          ? `${formatKzt(line.price)} за слушателя, оплата позже`
          : line.recorded
            ? 'Цену сообщит менеджер'
            : 'Стоимость уточнит менеджер'}
      </span>
    </p>
  )
}

/**
 * Курс в корзине (18.12.2026, вечер) — та же строка, что группа в расписании: листок с датой старта,
 * название, время и формат, остальное серым. Обложки нет (тёмная плашка отменена). Ниже — что будет
 * дальше («Оплата на сайте» или «После звонка менеджера»), места и сумма. «Вся сумма или бронь»
 * выбирается один раз под списком курсов (аудит 25.12). У резерва и заявки места — сколько человек.
 */
export function CartItem({ line, seats, mode, error, onSeats, onRemove, onKeep }: Props) {
  const text = CART_PATH_TEXT[line.path]
  const paid = line.path === 'pay' || line.path === 'confirm'
  const length = line.start
    ? launchLength({ days: line.days, start: line.start, end: line.end })
    : null
  const fee = paid ? line.bookingFee : null
  const sum = splitDue(line.price, seats, fee && mode === 'booking' ? fee : null)
  return (
    <article className={styles.item}>
      <span className={styles.date}>
        <LaunchDate start={line.start} recorded={line.recorded} />
      </span>
      <div className={styles.main}>
        <div className={styles.head}>
          <h2 className={styles.title}>
            <Link href={`/courses/${line.slug}`}>{line.title}</Link>
          </h2>
          <button type="button" className={styles.remove} onClick={onRemove}>
            <Trash2 size={16} strokeWidth={1.75} aria-hidden />
            Убрать
          </button>
        </div>
        <p className={styles.facts}>
          {(line.time || line.weekdays) && (
            <span className={styles.time}>
              {[line.weekdays, line.time].filter(Boolean).join(' ')}
            </span>
          )}
          {line.offline ? (
            <span className={styles.offline}>Очно в Астане</span>
          ) : (
            line.start && <span>онлайн</span>
          )}
          {length && <span>{length}</span>}
          {!line.start && (
            <span>{line.recorded ? 'Курс в записи' : 'Дату и время согласует менеджер'}</span>
          )}
        </p>
      </div>
      <div className={styles.more}>
        <p className={styles.next}>
          <span className={`${styles.path} ${styles[line.path]}`}>{text.label}</span>
          <span>
            {line.closed
              ? `${line.closed}. ${CLOSED_NOTE}`
              : line.recorded
                ? RECORDED_NOTE
                : text.note}
          </span>
        </p>
        <div className={styles.foot}>
          <div className={styles.seats}>
            <button
              type="button"
              className={styles.step}
              onClick={() => onSeats(seats - 1)}
              disabled={seats <= 1}
              aria-label="Меньше мест"
            >
              <Minus size={16} strokeWidth={1.75} aria-hidden />
            </button>
            <span className={styles.count} aria-live="polite">
              {seats} {paid ? seatWord(seats) : personWord(seats)}
            </span>
            <button
              type="button"
              className={styles.step}
              onClick={() => onSeats(seats + 1)}
              disabled={seats >= line.seatsMax}
              aria-label="Больше мест"
            >
              <Plus size={16} strokeWidth={1.75} aria-hidden />
            </button>
          </div>
          <LineSum line={line} seats={seats} due={sum.due} rest={sum.rest} paid={paid} />
        </div>
        <div className={styles.status} role="status">
          <SeatsNote line={line} seats={seats} />
        </div>
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        {onKeep && (
          <button type="button" className={styles.keep} onClick={onKeep}>
            Оставить только этот<span className="visually-hidden">: {line.title}</span>
          </button>
        )}
      </div>
    </article>
  )
}
