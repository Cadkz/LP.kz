'use client'

import { FileDown } from 'lucide-react'
import { type FormEvent, useRef, useState } from 'react'
import { CONSENT_TEXT, validateFields } from '@/domain/courseRequest.mjs'
import { track } from '@/lib/analytics'
import { Button, ButtonLink } from '../Button/Button'
import { OrderInput } from '../OrderInput/OrderInput'
import styles from './CourseProgramPdf.module.css'

type Done = { url: string; mailed: boolean }

/**
 * «Скачать программу курса» за контакт (GROWTH 9): для тех, кто пока смотрит. Сначала одна кнопка;
 * по нажатию — имя, телефон и почта по желанию. Контакт уходит лидом менеджеру, PDF открывается
 * по ссылке (и приходит на почту, если вписана).
 */
export function CourseProgramPdf({ course, title }: { course: string; title: string }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [done, setDone] = useState<Done | null>(null)
  const key = useRef<string | null>(null)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const data = {
      kind: 'program',
      course,
      name: String(form.get('name') ?? ''),
      phone: String(form.get('phone') ?? ''),
      email: String(form.get('email') ?? ''),
      consent: form.get('consent') === 'on',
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
      const response = await fetch('/api/course-program', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          ...data,
          idempotencyKey: key.current,
          page: window.location.pathname,
        }),
      })
      const reply = await response.json().catch(() => ({}))
      if (response.ok && typeof reply.url === 'string') {
        setDone({ url: reply.url, mailed: Boolean(reply.mailed) })
        track('program_download', { course })
      } else
        setErrors({
          ...(reply.errors ?? {}),
          form: reply.errors?.form ?? reply.error ?? 'Не получилось. Попробуйте ещё раз.',
        })
    } catch {
      setErrors({ form: 'Нет связи с сайтом. Проверьте интернет и попробуйте ещё раз.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className={styles.box} aria-labelledby="program-pdf-title" id="program-pdf">
      <div className={styles.head}>
        <FileDown size={24} strokeWidth={1.75} aria-hidden className={styles.icon} />
        <div>
          <h2 id="program-pdf-title" className={styles.title}>
            Программа курса в PDF
          </h2>
          <p className={styles.lead}>
            Покажите руководителю или изучите спокойно: модули, чему научитесь, ближайшая группа.
          </p>
        </div>
      </div>
      {done ? (
        <div className={styles.done} role="status">
          <ButtonLink href={done.url} external>
            Открыть программу «{title}»
          </ButtonLink>
          <p className={styles.note}>
            {done.mailed
              ? 'Копию отправили на вашу почту. Менеджер позвонит, если захотите записаться или будут вопросы.'
              : 'Менеджер позвонит, если захотите записаться или будут вопросы.'}
          </p>
        </div>
      ) : open ? (
        <form className={styles.form} onSubmit={onSubmit} noValidate>
          <div className={styles.grid}>
            <OrderInput name="name" label="Имя" autoComplete="name" error={errors.name} />
            <OrderInput
              name="phone"
              label="Телефон"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="+7 701 123-45-67"
              error={errors.phone}
            />
            <OrderInput
              name="email"
              label="Почта (если прислать копию)"
              type="email"
              inputMode="email"
              autoComplete="email"
              optional
              error={errors.email}
            />
          </div>
          <label className={styles.consent}>
            <input type="checkbox" name="consent" className={styles.check} />
            <span>{CONSENT_TEXT}</span>
          </label>
          {errors.consent && <p className={styles.error}>{errors.consent}</p>}
          {errors.form && (
            <p className={styles.error} role="alert">
              {errors.form}
            </p>
          )}
          <Button type="submit" disabled={busy}>
            {busy ? 'Готовим PDF…' : 'Получить программу'}
          </Button>
        </form>
      ) : (
        <Button type="button" variant="outline" onClick={() => setOpen(true)}>
          Скачать программу курса
        </Button>
      )}
    </section>
  )
}
