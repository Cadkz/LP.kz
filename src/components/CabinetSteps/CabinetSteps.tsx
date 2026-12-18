import { Check } from 'lucide-react'
import styles from './CabinetSteps.module.css'

const STEPS = ['Почта', 'Код из письма', 'Имя и пароль']

/** Шаги регистрации: два пройдены, третий — сейчас. */
export function CabinetSteps() {
  return (
    <ol className={styles.steps} aria-label="Шаги регистрации">
      {STEPS.map((step, i) => {
        const done = i < STEPS.length - 1
        return (
          <li
            key={step}
            className={done ? styles.done : styles.current}
            aria-current={done ? undefined : 'step'}
          >
            <span className={styles.mark}>
              {done ? <Check size={16} strokeWidth={2} aria-hidden /> : i + 1}
            </span>
            {step}
            {done && <span className={styles.hidden}> — готово</span>}
          </li>
        )
      })}
    </ol>
  )
}
