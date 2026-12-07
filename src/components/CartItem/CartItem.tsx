import { Minus, Plus, Trash2 } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { CART_PATH_TEXT } from '@/domain/cart.mjs'
import type { CartLine } from '@/lib/cartPreview'
import { formatKzt } from '@/lib/format'
import styles from './CartItem.module.css'

type Props = {
  line: CartLine
  seats: number
  onSeats: (seats: number) => void
  onRemove: () => void
}

const seatWord = (n: number) => {
  const last = n % 10
  const tens = n % 100
  if (last === 1 && tens !== 11) return 'место'
  if (last >= 2 && last <= 4 && (tens < 12 || tens > 14)) return 'места'
  return 'мест'
}

/**
 * Курс в корзине: обложка, даты и формат, путь (оплата сразу / после подтверждения / резерв /
 * заявка) с пояснением, что будет дальше, места и сумма. У резерва и заявки места — сколько человек.
 */
export function CartItem({ line, seats, onSeats, onRemove }: Props) {
  const text = CART_PATH_TEXT[line.path]
  const paid = line.path === 'pay' || line.path === 'confirm'
  const meta = [line.period ?? 'Дата не назначена', line.format, line.time].filter(Boolean)
  return (
    <article className={styles.item}>
      <div className={styles.thumb}>
        <Image src={line.image} alt="" fill quality={90} sizes="160px" />
      </div>
      <div className={styles.body}>
        <div className={styles.head}>
          <span className={`${styles.path} ${styles[line.path]}`}>{text.label}</span>
          <button type="button" className={styles.remove} onClick={onRemove}>
            <Trash2 size={16} strokeWidth={1.75} aria-hidden />
            Убрать
          </button>
        </div>
        <h3 className={styles.title}>
          <Link href={`/courses/${line.slug}`}>{line.title}</Link>
        </h3>
        <p className={styles.meta}>{meta.join(' · ')}</p>
        <p className={styles.note}>{text.note}</p>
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
              {seats} {paid ? seatWord(seats) : seats === 1 ? 'человек' : 'человека'}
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
          <p className={styles.sum}>
            {line.price && paid ? (
              <>
                {seats > 1 && (
                  <span className={styles.each}>
                    {formatKzt(line.price)} × {seats}
                  </span>
                )}
                <span className={styles.total}>{formatKzt(line.price * seats)}</span>
              </>
            ) : line.price ? (
              <span className={styles.each}>
                {formatKzt(line.price)} за слушателя, оплата позже
              </span>
            ) : (
              <span className={styles.each}>Стоимость уточнит менеджер</span>
            )}
          </p>
        </div>
      </div>
    </article>
  )
}
