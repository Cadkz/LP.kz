'use client'

import styles from '../OrderMoney/OrderMoney.module.css'

type Props = {
  legend: string
  seats: { key: string; name: string }[]
  value: string[]
  onChange: (keys: string[]) => void
}

/** Кого касается: места заказа галочками. */
export function SeatPick({ legend, seats, value, onChange }: Props) {
  return (
    <fieldset className={styles.pick}>
      <legend>{legend}</legend>
      {seats.map((seat) => (
        <label key={seat.key}>
          <input
            type="checkbox"
            checked={value.includes(seat.key)}
            onChange={(event) =>
              onChange(
                event.target.checked
                  ? [...value, seat.key]
                  : value.filter((key) => key !== seat.key),
              )
            }
          />
          {seat.name}
        </label>
      ))}
    </fieldset>
  )
}
