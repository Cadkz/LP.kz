import styles from './RefundTerms.module.css'

/**
 * «Если передумаете» — до какого дня вернём всё и что удержим позже (владелец, 30.12.2026). Стоит до
 * кнопки оплаты: в корзине и на странице оплаты заказа. Слова — src/domain/refundRules.mjs.
 */
export function RefundTerms({ terms }: { terms: string[] }) {
  if (!terms.length) return null
  return (
    <section className={styles.box} aria-label="Если передумаете">
      <p className={styles.title}>Если передумаете</p>
      {terms.map((text) => (
        <p key={text}>{text}</p>
      ))}
      <p>
        <a href="/about/refund" target="_blank" rel="noreferrer" className="touch-zone">
          Правила возврата
        </a>
      </p>
    </section>
  )
}
