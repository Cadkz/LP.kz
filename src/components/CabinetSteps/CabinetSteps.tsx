import { Check } from 'lucide-react'
import styles from './CabinetSteps.module.css'

const SIGNUP = ['Почта', 'Код из письма', 'Имя и пароль']

type Props = {
  /** Названия шагов; по умолчанию — регистрация. */
  steps?: readonly string[]
  /** Номер текущего шага с нуля; по умолчанию — последний. */
  current?: number
  label?: string
  /** В строку (анкета) или столбиком (регистрация). */
  row?: boolean
}

/** Шаги: пройденные — галочкой, текущий — тёмным квадратом, следующие — номером. */
export function CabinetSteps({
  steps = SIGNUP,
  current = steps.length - 1,
  label = 'Шаги регистрации',
  row = false,
}: Props) {
  return (
    <ol className={row ? `${styles.steps} ${styles.row}` : styles.steps} aria-label={label}>
      {steps.map((step, i) => {
        const done = i < current
        const now = i === current
        return (
          <li
            key={step}
            className={done ? styles.done : now ? styles.current : styles.next}
            aria-current={now ? 'step' : undefined}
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
