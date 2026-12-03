import { formatKzt } from '@/lib/format'
import type { OrderLaunch } from '@/lib/orderContext'
import { OrderSection, orderSectionStyles as section } from '../OrderSection/OrderSection'
import { requestFieldStyles as field, RequestField } from '../RequestField/RequestField'

type Props = {
  launches: OrderLaunch[]
  launch: OrderLaunch
  seats: number
  onLaunch: (id: number) => void
  onSeats: (seats: number) => void
  error?: string
}

/** «1–14 декабря, онлайн в Zoom, 120 000 ₸ за слушателя». */
const label = (item: OrderLaunch) =>
  `${item.period}, ${item.formatText}, ${formatKzt(item.price)} за слушателя`

/** Даты курса (выбор, если запусков несколько) и количество мест. */
export function OrderLaunchPick({ launches, launch, seats, onLaunch, onSeats, error }: Props) {
  return (
    <OrderSection title="Даты и места">
      <div className={section.grid}>
        <div className={section.wide}>
          {launches.length > 1 ? (
            <RequestField id="launch" label="Даты">
              <select
                id="launch"
                name="launch"
                value={launch.id}
                onChange={(event) => onLaunch(Number(event.target.value))}
                className={field.input}
              >
                {launches.map((item) => (
                  <option key={item.id} value={item.id}>
                    {label(item)}
                  </option>
                ))}
              </select>
            </RequestField>
          ) : (
            <>
              <input type="hidden" name="launch" value={launch.id} />
              <p className={section.note}>{label(launch)}</p>
            </>
          )}
        </div>
        <RequestField
          id="seats"
          label="Сколько мест"
          hint="На каждое место — свой слушатель"
          error={error}
        >
          <select
            id="seats"
            name="seats"
            value={seats}
            onChange={(event) => onSeats(Number(event.target.value))}
            className={field.input}
            aria-invalid={Boolean(error)}
          >
            {Array.from({ length: launch.seatsMax }, (_, index) => index + 1).map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </RequestField>
      </div>
    </OrderSection>
  )
}
