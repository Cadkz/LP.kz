'use client'

import { useState } from 'react'
import { HELP_TOPICS, type HelpTopic } from '@/domain/student.mjs'
import { type CabinetReply, cabinetCall } from '@/lib/cabinetCall'
import { Button } from '../Button/Button'
import {
  CabinetForm,
  CabinetMessage,
  cabinetFormStyles as styles,
} from '../CabinetForm/CabinetForm'
import { OrderInput } from '../OrderInput/OrderInput'
import { requestFieldStyles as field, RequestField } from '../RequestField/RequestField'

const HINTS: Record<HelpTopic, string> = {
  find: 'Какой курс, когда учились или оплатили, на какое имя и почту. Есть номер заказа — напишите его.',
  certificate: 'Какой курс и что исправить.',
  delete: 'По желанию: почему удаляете. Удалятся кабинет и доступ к курсам, вернуть их нельзя.',
  other: 'Напишите вопрос, менеджер ответит.',
}

type Props = { topic: HelpTopic; phone: string; disabled: boolean }

/** Обращение к менеджеру из кабинета: почты и ФИО подставит сайт. */
export function CabinetHelp({ topic: initial, phone: known, disabled }: Props) {
  const [topic, setTopic] = useState<HelpTopic>(initial)
  const [phone, setPhone] = useState(known)
  const [message, setMessage] = useState('')
  const [reply, setReply] = useState<CabinetReply>({})
  const [busy, setBusy] = useState(false)

  async function submit() {
    if (busy) return
    setBusy(true)
    setReply(await cabinetCall('profile', { action: 'help', topic, phone, message }))
    setBusy(false)
  }

  if (reply.number)
    return (
      <div role="status">
        <p className={styles.text}>
          <strong>Отправили, номер {reply.number}.</strong> Менеджер свяжется с вами в рабочее
          время.
        </p>
      </div>
    )
  return (
    <CabinetForm onSubmit={submit} disabled={disabled} title="Написать менеджеру">
      <RequestField id="topic" label="Что случилось">
        <select
          id="topic"
          className={field.input}
          value={topic}
          onChange={(event) => setTopic(event.target.value as HelpTopic)}
        >
          {Object.entries(HELP_TOPICS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </RequestField>
      <RequestField
        id="message"
        label="Подробнее"
        hint={HINTS[topic]}
        error={reply.errors?.message}
        required={topic !== 'delete'}
      >
        <textarea
          id="message"
          className={`${field.input} ${field.textarea}`}
          value={message}
          aria-invalid={Boolean(reply.errors?.message)}
          onChange={(event) => setMessage(event.target.value)}
        />
      </RequestField>
      <OrderInput
        name="phone"
        label="Телефон"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder="+7 701 123-45-67"
        hint="Позвоним или напишем в WhatsApp. Код из письма не спросим"
        value={phone}
        error={reply.errors?.phone}
        onChange={(event) => setPhone(event.target.value)}
      />
      {!reply.errors && <CabinetMessage error={reply.error} />}
      <Button type="submit" disabled={busy || disabled}>
        {busy ? 'Отправляем…' : 'Отправить'}
      </Button>
    </CabinetForm>
  )
}
