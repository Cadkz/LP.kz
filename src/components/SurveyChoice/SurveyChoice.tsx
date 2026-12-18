import { requestFieldStyles as field } from '../RequestField/RequestField'
import styles from './SurveyChoice.module.css'

type Props = {
  name: string
  title: string
  options: readonly string[]
  value: string
  onChange: (value: string) => void
  /** «Другое» своими словами — поле под вариантами. */
  other?: { name: string; value: string; onChange: (value: string) => void }
}

/** Вопрос с вариантами: строки-карточки, выбранная — тёмной рамкой; можно не отвечать. */
export function SurveyChoice({ name, title, options, value, onChange, other }: Props) {
  return (
    <fieldset className={styles.choice}>
      <legend className={styles.title}>{title}</legend>
      <div className={styles.options}>
        {options.map((option) => (
          <label key={option} className={styles.option}>
            <input
              type="radio"
              name={name}
              value={option}
              checked={value === option}
              onChange={() => onChange(option)}
            />
            <span>{option}</span>
          </label>
        ))}
      </div>
      {other && (
        <label className={styles.other}>
          <span className={styles.otherLabel}>Другое</span>
          <input
            name={other.name}
            className={field.input}
            maxLength={200}
            value={other.value}
            onChange={(event) => other.onChange(event.target.value)}
          />
        </label>
      )}
    </fieldset>
  )
}
