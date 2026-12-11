import { formatKzt } from '@/lib/format'
import styles from './CartMobileBar.module.css'

type Props = { label: string; sum: number | null }

/**
 * Полоса внизу экрана на телефоне: сколько платить и переход к итогу. Итог на телефоне — в конце
 * длинной формы, без полосы сумму не видно, пока не долистаешь.
 */
export function CartMobileBar({ label, sum }: Props) {
  return (
    <div className={styles.bar} data-bottom-bar>
      <span className={styles.text}>
        <span className={styles.label}>{label}</span>
        {sum !== null && <span className={styles.sum}>{formatKzt(sum)}</span>}
      </span>
      <a href="#cart-total" className={styles.go}>
        К оформлению
      </a>
    </div>
  )
}
