import { plural } from '@/domain/homeStats.mjs'
import styles from './CabinetProgress.module.css'

/** «Прошло 4 из 10», «Курс пройден» или «12 занятий» до старта — и полоска. Занятий в группе нет — ничего. */
export function CabinetProgress({
  passed,
  total,
  unsure = false,
}: {
  passed: number
  total: number
  /** Дни уроков не подтверждены: сколько уже прошло, точно не знаем. */
  unsure?: boolean
}) {
  if (!total) return null
  const done = Math.min(passed, total)
  const count = `${total} ${plural(total, 'занятие', 'занятия', 'занятий')}`
  if (unsure)
    return (
      <div className={styles.progress}>
        <span className={styles.text}>{count}</span>
      </div>
    )
  const text = done === total ? 'Курс пройден' : done === 0 ? count : `Прошло ${done} из ${total}`
  return (
    <div className={styles.progress}>
      <span className={styles.text}>{text}</span>
      <progress className={styles.bar} max={total} value={done} aria-label={text} />
    </div>
  )
}
