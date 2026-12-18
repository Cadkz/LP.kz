import { plural } from '@/domain/homeStats.mjs'
import styles from './CabinetProgress.module.css'

/** «Прошло 4 из 10», «Курс пройден» или «12 занятий» до старта — и полоска. Занятий в группе нет — ничего. */
export function CabinetProgress({ passed, total }: { passed: number; total: number }) {
  if (!total) return null
  const done = Math.min(passed, total)
  const text =
    done === total
      ? 'Курс пройден'
      : done === 0
        ? `${total} ${plural(total, 'занятие', 'занятия', 'занятий')}`
        : `Прошло ${done} из ${total}`
  return (
    <div className={styles.progress}>
      <span className={styles.text}>{text}</span>
      <progress className={styles.bar} max={total} value={done} aria-label={text} />
    </div>
  )
}
