import styles from './RefundTerms.module.css'

/**
 * «Если передумаете» — до какого дня вернём всё и что удержим позже (владелец, 30.12.2026). Стоит до
 * кнопки оплаты: в корзине и на странице оплаты заказа. Слова — src/domain/refundRules.mjs.
 * `brief` — в корзине видна одна короткая фраза, полные условия открываются по «Подробнее».
 */
export function RefundTerms({ terms, brief }: { terms: string[]; brief?: string | null }) {
  if (!terms.length) return null
  const rules = (
    <p>
      <a href="/about/refund" target="_blank" rel="noreferrer" className="touch-zone">
        Правила возврата
      </a>
    </p>
  )
  if (brief)
    return (
      <section aria-label="Если передумаете">
        <details className={styles.fold}>
          <summary>
            {brief} <span className={styles.more}>Подробнее</span>
          </summary>
          <div className={styles.box}>
            {terms.map((text) => (
              <p key={text}>{text}</p>
            ))}
            {rules}
          </div>
        </details>
      </section>
    )
  return (
    <section className={styles.box} aria-label="Если передумаете">
      <p className={styles.title}>Если передумаете</p>
      {terms.map((text) => (
        <p key={text}>{text}</p>
      ))}
      {rules}
    </section>
  )
}
