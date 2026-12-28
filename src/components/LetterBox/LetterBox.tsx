'use client'

import { useId, useState } from 'react'
import type { LetterPreview } from '@/lib/changes/launchLetters'
import { AdminButton } from '../AdminButton/AdminButton'
import styles from '../OrderMoney/OrderMoney.module.css'

export type LetterPerson = {
  key: string
  name: string
  contact: string
  status?: string
  email: boolean
  pending: boolean
  notice: string | null
  /** Отмечен сразу: место оплачено. */
  held?: boolean
}

type Props = {
  people: LetterPerson[]
  letters: LetterPreview[]
  mail: boolean
  busy: boolean
  /** Показать текст заново с пояснением менеджера. */
  onNote: (note: string) => void
  onSend: (keys: string[], note: string) => void
  /** Позвонили или написали сами — письма не нужно. */
  onSkip: (keys: string[]) => void
}

type RowProps = {
  person: LetterPerson
  checked: boolean
  busy: boolean
  onChange: (on: boolean) => void
}

/** Человек в списке: ещё не знает — с галочкой, уже сообщили — когда и кто. */
function PersonRow({ person, checked, busy, onChange }: RowProps) {
  const about = (
    <span>
      {person.name}
      <span className={styles.muted}>
        {' '}
        {[person.contact, person.status].filter(Boolean).join(' · ')}
      </span>
    </span>
  )
  return (
    <li>
      {person.pending ? (
        <label>
          <input
            type="checkbox"
            checked={checked}
            disabled={busy}
            onChange={(event) => onChange(event.target.checked)}
          />
          {about}
        </label>
      ) : (
        about
      )}
      {person.notice && <p className={styles.muted}>{person.notice}</p>}
    </li>
  )
}

/**
 * Готовое письмо о перемене: кому, текст и кнопка. Само не уходит. Кому уже отправили, выбрать нельзя —
 * второго письма не будет.
 */
export function LetterBox({ people, letters, mail, busy, onNote, onSend, onSkip }: Props) {
  const id = useId()
  const [marks, setMarks] = useState<Record<string, boolean>>({})
  const [note, setNote] = useState('')
  const picked = (person: LetterPerson) =>
    person.pending && (marks[person.key] ?? person.held !== false)
  const chosen = people.filter(picked)
  const mailed = chosen.filter((person) => person.email)
  const waiting = people.some((person) => person.pending)
  return (
    <div className={styles.letter}>
      <ul className={styles.people}>
        {people.map((person) => (
          <PersonRow
            key={person.key}
            person={person}
            checked={picked(person)}
            busy={busy}
            onChange={(on) => setMarks({ ...marks, [person.key]: on })}
          />
        ))}
      </ul>
      {waiting && (
        <>
          <label className={styles.field} htmlFor={id}>
            Пояснение в письме (по желанию)
            <textarea
              id={id}
              rows={2}
              maxLength={500}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              onBlur={() => onNote(note)}
            />
          </label>
          {letters.map((letter) => (
            <details key={letter.to} className={styles.preview}>
              <summary>
                Текст письма: {letter.to.toLowerCase()}. Тема: {letter.subject}
              </summary>
              <p className={styles.text}>{letter.text}</p>
            </details>
          ))}
          {!mail && <p className={styles.error}>Почта сайта не настроена — сообщите людям сами.</p>}
          <div className={styles.actions}>
            <AdminButton
              disabled={busy || !mail || !mailed.length}
              onClick={() =>
                onSend(
                  mailed.map((person) => person.key),
                  note,
                )
              }
            >
              {busy ? 'Отправляю…' : `Отправить письмо: ${mailed.length}`}
            </AdminButton>
            <AdminButton
              secondary
              disabled={busy || !chosen.length}
              onClick={() => onSkip(chosen.map((person) => person.key))}
            >
              Сообщили сами, письмо не нужно
            </AdminButton>
          </div>
        </>
      )}
    </div>
  )
}
