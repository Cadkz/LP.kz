import { requestFieldStyles as field, RequestField } from '../RequestField/RequestField'

type Props = {
  name: string
  label: string
  value: string
  hint?: string
  error?: string
  required?: boolean
  onChange: (value: string) => void
}

/** Ответ своими словами в анкете: поле в несколько строк. */
export function SurveyArea({ name, label, value, hint, error, required, onChange }: Props) {
  return (
    <RequestField id={name} label={label} hint={hint} error={error} required={required}>
      <textarea
        id={name}
        name={name}
        className={`${field.input} ${field.textarea}`}
        maxLength={3000}
        value={value}
        aria-invalid={Boolean(error)}
        aria-required={required}
        onChange={(event) => onChange(event.target.value)}
      />
    </RequestField>
  )
}
