'use client'

import { ArrowLeft } from 'lucide-react'
import { type FormEvent, useRef, useState } from 'react'
import { CONSENT_TEXT, validateFields } from '@/domain/courseRequest.mjs'
import type { HandoffPrefill } from '@/lib/useAssistant'
import { Button, ButtonLink } from '../Button/Button'
import { WhatsappIcon } from '../icons/icons'
import { requestFieldStyles as field, RequestField } from '../RequestField/RequestField'
import styles from './AssistantHandoff.module.css'

type Props = {
  conversationId: string
  /** Что Лайни собрала в чате: имя и телефон подставлены в поля, остальное уйдёт менеджеру списком. */
  prefill?: HandoffPrefill
  /** Ссылка WhatsApp с уже набранным текстом: что собрала и посчитала Лайни (whatsappMessage). */
  whatsappHref: string | null
  onBack: () => void
}

type Sent = { number: string; crm: 'sent' | 'queued' | 'demo'; mode: 'demo' | 'live' }

/** Что дальше — только правда, как в форме заявки (RequestDone). */
function doneText({ crm, mode }: Sent) {
  if (crm === 'sent') return 'Менеджер увидит весь разговор и свяжется с вами в рабочее время.'
  if (crm === 'queued') return 'Менеджер получит заявку в ближайшие минуты и свяжется с вами.'
  return mode === 'demo'
    ? 'Это тестовая копия сайта: заявка сохранена, но менеджерам пока не передаётся.'
    : 'Заявка сохранена, менеджер увидит её в рабочее время и свяжется с вами.'
}

/**
 * «Передать менеджеру» из чата: имя, телефон, комментарий, согласие. Заявка (вид «Вопрос»)
 * уходит в /api/request с ключом разговора — переписку и собранное Лайни (курс, сколько человек,
 * почта, организация) сервер берёт из своей базы и кладёт в лид Битрикс24. Если Лайни уже собрала
 * контакты, они подставлены: клиент проверяет и подтверждает сам. В демо честно говорим, что
 * менеджерам заявка не уходит.
 */
export function AssistantHandoff({ conversationId, prefill, whatsappHref, onBack }: Props) {
  const key = useRef<string | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState<Sent | null>(null)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const data = {
      kind: 'question',
      name: String(form.get('name') ?? ''),
      phone: String(form.get('phone') ?? ''),
      // Комментарий необязателен: вопрос — вся переписка, её менеджер видит в лиде.
      comment: String(form.get('comment') ?? ''),
      consent: form.get('consent') === 'on',
      conversationId,
    }
    const checked = validateFields(data)
    setErrors(checked.ok ? {} : checked.errors)
    if (!checked.ok) return
    key.current ??= crypto.randomUUID()
    setSending(true)
    try {
      const response = await fetch('/api/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...data,
          idempotencyKey: key.current,
          course: null,
          page: window.location.pathname,
        }),
      })
      const result = await response.json()
      if (response.ok) setSent({ number: result.number, crm: result.crm, mode: result.mode })
      else if (result.errors) setErrors(result.errors)
      else setErrors({ form: result.error || 'Не удалось отправить заявку' })
    } catch {
      setErrors({ form: 'Нет связи с сервером. Проверьте интернет и отправьте ещё раз.' })
    } finally {
      setSending(false)
    }
  }

  return (
    <div className={styles.handoff}>
      <button type="button" className={styles.back} onClick={onBack} data-autofocus>
        <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
        Вернуться к разговору
      </button>
      {sent ? (
        <div className={styles.done} role="status">
          <p className={styles.doneTitle}>Заявка {sent.number} сохранена вместе с перепиской</p>
          <p>{doneText(sent)}</p>
        </div>
      ) : (
        <form className={styles.form} onSubmit={submit} noValidate>
          <div>
            <h3 className={styles.title}>Передать разговор менеджеру</h3>
            <p className={styles.lead}>Менеджер увидит всю переписку и продолжит с этого места.</p>
          </div>
          {prefill && prefill.details.length > 0 && (
            <dl className={styles.details}>
              {prefill.details.map((item) => (
                <div key={item.title} className={styles.detail}>
                  <dt>{item.title}</dt>
                  <dd>{item.value}</dd>
                </div>
              ))}
            </dl>
          )}
          <RequestField id="laini-name" label="Имя" required error={errors.name}>
            <input
              id="laini-name"
              name="name"
              autoComplete="name"
              defaultValue={prefill?.name}
              className={field.input}
              aria-invalid={Boolean(errors.name)}
            />
          </RequestField>
          <RequestField id="laini-phone" label="Телефон" required error={errors.phone}>
            <input
              id="laini-phone"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="+7 701 123-45-67"
              defaultValue={prefill?.phone}
              className={field.input}
              aria-invalid={Boolean(errors.phone)}
            />
          </RequestField>
          <RequestField
            id="laini-comment"
            label="Комментарий"
            hint="Необязательно. Например, когда удобно говорить."
            error={errors.comment}
          >
            <textarea
              id="laini-comment"
              name="comment"
              rows={2}
              maxLength={1000}
              className={`${field.input} ${field.textarea}`}
            />
          </RequestField>
          <label className={styles.consent}>
            <input type="checkbox" name="consent" className={styles.check} />
            <span>{CONSENT_TEXT}</span>
          </label>
          {(errors.consent || errors.form) && (
            <p className={styles.error} role="alert">
              {errors.consent || errors.form}
            </p>
          )}
          <Button type="submit" block disabled={sending || !conversationId}>
            {sending ? 'Отправляю…' : 'Передать менеджеру'}
          </Button>
        </form>
      )}
      {whatsappHref && (
        <ButtonLink href={whatsappHref} variant="outline" block external>
          <WhatsappIcon size={20} />
          Написать в WhatsApp
        </ButtonLink>
      )}
    </div>
  )
}
