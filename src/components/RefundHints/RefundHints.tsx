import styles from '../OrderMoney/OrderMoney.module.css'

/** Сколько вернуть по правилам, если клиент отказался сегодня сам (src/domain/refundRules.mjs). */
export function RefundHints({ hints }: { hints: string[] }) {
  if (!hints.length) return null
  return (
    <div className={styles.note}>
      {hints.map((hint) => (
        <p key={hint}>{hint}</p>
      ))}
      <p>Отменил или перенёс центр — вернуть всё без удержаний или перевести в другую группу.</p>
    </div>
  )
}
