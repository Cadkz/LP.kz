'use client'

import { type FormEvent, useRef, useState } from 'react'
import { CONSENT_TEXT, emailRequired, seatsRange, validateFields } from '@/domain/courseRequest.mjs'
import { track } from '@/lib/analytics'
import type { RequestKind } from '@/lib/catalog'
import { Button } from '../Button/Button'
import { RequestDone, type RequestResult } from '../RequestDone/RequestDone'
import { RequestFields } from '../RequestFields/RequestFields'
import styles from './RequestForm.module.css'

export type LaunchOption = { id: number; label: string }

type Props = {
  kind: RequestKind
  course: string | null
  launches: LaunchOption[]
  launch: number | null
  page: string
  /** О чём вопрос: готовый текст и подсказка в поле. */
  topic?: { text: string; hint: string } | null
}

const SUBMIT: Record<RequestKind, string> = {
  signup: 'Отправить заявку',
  reserve: 'Записаться в резерв',
  corporate: 'Отправить заявку',
  question: 'Отправить вопрос',
}

/**
 * Форма заявки: имя, телефон, почта, места или размер группы, комментарий, согласие. Проверка —
 * те же правила, что на сервере (src/domain/courseRequest.mjs). Ключ повтора один на попытку:
 * повторное нажатие или обрыв связи не создают вторую заявку.
 */
export function RequestForm({ kind, course, launches, launch, page, topic = null }: Props) {
  const key = useRef<string | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<RequestResult | null>(null)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const value = (name: string) => String(form.get(name) ?? '')
    const range = seatsRange(kind)
    const data = {
      kind,
      course,
      launch: value('launch') || null,
      name: value('name'),
      phone: value('phone'),
      email: value('email'),
      company: value('company'),
      seats: range ? Number(value('seats') || range.initial) : null,
      comment: value('comment'),
      consent: form.get('consent') === 'on',
      page,
    }
    const checked = validateFields(data)
    if (!checked.ok) {
      setErrors(checked.errors)
      return
    }
    key.current ??= crypto.randomUUID()
    setBusy(true)
    setErrors({})
    try {
      const response = await fetch('/api/request', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...data, idempotencyKey: key.current }),
      })
      const reply = await response.json().catch(() => ({}))
      if (response.ok) {
        setResult({ ...reply, email: data.email })
        track('generate_lead', {
          course: typeof data.course === 'string' ? data.course : undefined,
        })
      } else if (reply.errors) setErrors(reply.errors)
      else setErrors({ form: reply.error ?? 'Не удалось отправить. Повторите через минуту.' })
    } catch {
      setErrors({ form: 'Нет связи с сайтом. Проверьте интернет и отправьте ещё раз.' })
    } finally {
      setBusy(false)
    }
  }

  if (result) return <RequestDone result={result} />
  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <RequestFields
        kind={kind}
        launches={launches}
        launch={launch}
        errors={errors}
        emailRequired={emailRequired(kind)}
        topic={topic}
      />
      <label className={styles.consent}>
        <input type="checkbox" name="consent" className={styles.check} />
        <span>{CONSENT_TEXT}</span>
      </label>
      {errors.consent && (
        <p className={styles.error} role="alert">
          {errors.consent}
        </p>
      )}
      {errors.form && (
        <p className={styles.error} role="alert">
          {errors.form}
        </p>
      )}
      <Button type="submit" disabled={busy}>
        {busy ? 'Отправляю…' : SUBMIT[kind]}
      </Button>
    </form>
  )
}
