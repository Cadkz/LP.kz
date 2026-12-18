import styles from './SurveyRating.module.css'

type Props = {
  name: string
  label: string
  value: number
  error?: string
  onChange: (value: number) => void
}

const SCORES = [1, 2, 3, 4, 5]

/** Оценка от 1 до 5: пять квадратов, выбранный — тёмный. Обязательна. */
export function SurveyRating({ name, label, value, error, onChange }: Props) {
  return (
    <fieldset className={styles.rating} aria-invalid={Boolean(error)}>
      <legend className={styles.label}>
        {label}
        <span className={styles.required}> *</span>
      </legend>
      <div className={styles.scores}>
        {SCORES.map((score) => (
          <label key={score} className={styles.score}>
            <input
              type="radio"
              name={name}
              value={score}
              checked={value === score}
              onChange={() => onChange(score)}
            />
            <span>{score}</span>
          </label>
        ))}
      </div>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </fieldset>
  )
}
