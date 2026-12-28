import { seatsRange } from '@/domain/courseRequest.mjs'
import type { RequestKind } from '@/lib/catalog'
import { requestFieldStyles as field, RequestField } from '../RequestField/RequestField'
import styles from './RequestFields.module.css'

type Props = {
  kind: RequestKind
  launches: { id: number; label: string }[]
  launch: number | null
  errors: Record<string, string>
  emailRequired: boolean
  topic?: { text: string; hint: string } | null
}

const COMMENT: Record<RequestKind, { label: string; hint?: string }> = {
  signup: { label: 'Комментарий', hint: 'Например, нужен счёт на организацию' },
  reserve: { label: 'Комментарий' },
  corporate: {
    label: 'Пожелания',
    hint: 'Какие программы, удобные даты, очно или онлайн, уровень группы',
  },
  question: { label: 'Ваш вопрос' },
}

/** Ошибка поля для подсказки экранному чтецу. */
const described = (id: string, error?: string, hint?: string) =>
  error ? `${id}-error` : hint ? `${id}-hint` : undefined

/** Поля формы заявки: какие показывать — по виду заявки. */
export function RequestFields({ kind, launches, launch, errors, emailRequired, topic }: Props) {
  const range = seatsRange(kind)
  const comment = topic ? { ...COMMENT[kind], hint: topic.hint } : COMMENT[kind]
  const emailHint = emailRequired ? 'На неё придёт письмо, когда откроется запись' : undefined
  return (
    <div className={styles.grid}>
      {launches.length > 1 && (
        <div className={styles.wide}>
          <RequestField id="launch" label="Даты">
            <select
              id="launch"
              name="launch"
              defaultValue={launch ?? undefined}
              className={field.input}
            >
              {launches.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </RequestField>
        </div>
      )}
      {launches.length === 1 && <input type="hidden" name="launch" value={launches[0]?.id} />}
      <RequestField id="name" label="Имя" required error={errors.name}>
        <input
          id="name"
          name="name"
          autoComplete="name"
          className={field.input}
          aria-invalid={Boolean(errors.name)}
          aria-describedby={described('name', errors.name)}
        />
      </RequestField>
      <RequestField id="phone" label="Телефон" required error={errors.phone}>
        <input
          id="phone"
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="+7 701 123-45-67"
          className={field.input}
          aria-invalid={Boolean(errors.phone)}
          aria-describedby={described('phone', errors.phone)}
        />
      </RequestField>
      <RequestField
        id="email"
        label="Почта"
        required={emailRequired}
        hint={emailHint}
        error={errors.email}
      >
        <input
          id="email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          className={field.input}
          aria-invalid={Boolean(errors.email)}
          aria-describedby={described('email', errors.email, emailHint)}
        />
      </RequestField>
      {range && (
        <RequestField
          id="seats"
          label={kind === 'corporate' ? 'Человек в группе' : 'Сколько мест'}
          hint={kind === 'corporate' ? `От ${range.min} человек` : undefined}
          error={errors.seats}
        >
          <input
            id="seats"
            name="seats"
            type="number"
            inputMode="numeric"
            min={range.min}
            max={range.max}
            defaultValue={range.initial}
            className={field.input}
            aria-invalid={Boolean(errors.seats)}
          />
        </RequestField>
      )}
      {kind === 'corporate' && (
        <RequestField id="company" label="Организация" error={errors.company}>
          <input
            id="company"
            name="company"
            autoComplete="organization"
            className={field.input}
            aria-invalid={Boolean(errors.company)}
          />
        </RequestField>
      )}
      <div className={styles.wide}>
        <RequestField
          id="comment"
          label={comment.label}
          required={kind === 'question'}
          hint={comment.hint}
          error={errors.comment}
        >
          <textarea
            id="comment"
            name="comment"
            rows={4}
            maxLength={1000}
            defaultValue={topic?.text}
            className={`${field.input} ${field.textarea}`}
            aria-invalid={Boolean(errors.comment)}
            aria-describedby={described('comment', errors.comment, comment.hint)}
          />
        </RequestField>
      </div>
    </div>
  )
}
