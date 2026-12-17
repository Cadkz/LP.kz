'use client'

import { useState } from 'react'
import { STUDENT_CONSENT_LABEL, STUDENT_NEWS_LABEL } from '@/domain/student.mjs'
import { type CabinetReply, cabinetCall } from '@/lib/cabinetCall'
import { Button } from '../Button/Button'
import { CabinetExit } from '../CabinetExit/CabinetExit'
import {
  CabinetCheck,
  CabinetForm,
  CabinetMessage,
  cabinetFormStyles as styles,
} from '../CabinetForm/CabinetForm'
import { OrderInput } from '../OrderInput/OrderInput'

type Props = {
  email: string
  /** Имя из заказа или группы на эту почту; пусто — человек новый. */
  knownName: string
  /** Что входит в согласие. */
  points: string[]
}

/** Последний шаг регистрации: почта уже подтверждена кодом, остались ФИО и согласие. */
export function CabinetSignup({ email, knownName, points }: Props) {
  const [name, setName] = useState(knownName)
  const [consent, setConsent] = useState(false)
  const [news, setNews] = useState(false)
  const [reply, setReply] = useState<CabinetReply>({})
  const [busy, setBusy] = useState(false)

  async function submit() {
    if (busy) return
    setBusy(true)
    const result = await cabinetCall('signup', { name, consent, news })
    if (!result.error) return window.location.assign('/cabinet')
    setReply(result)
    setBusy(false)
  }

  return (
    <CabinetForm onSubmit={submit}>
      <p className={styles.text}>
        Почта <strong>{email}</strong> подтверждена.{' '}
        {knownName ? 'Проверьте, верно ли написано имя.' : 'Осталось написать, как вас зовут.'}
      </p>
      <OrderInput
        name="name"
        label="Фамилия, имя, отчество (при наличии)"
        hint="Так будет написано в сертификате"
        autoComplete="name"
        value={name}
        error={reply.errors?.name}
        onChange={(event) => {
          setName(event.target.value)
          setReply({})
        }}
      />
      <CabinetCheck
        name="consent"
        checked={consent}
        onChange={(value) => {
          setConsent(value)
          setReply({})
        }}
        error={reply.errors?.consent}
      >
        {STUDENT_CONSENT_LABEL}
      </CabinetCheck>
      <details className={styles.points}>
        <summary>Что входит в согласие</summary>
        <ul>
          {points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      </details>
      <CabinetCheck name="news" checked={news} onChange={setNews}>
        {STUDENT_NEWS_LABEL}
      </CabinetCheck>
      {!reply.errors && <CabinetMessage error={reply.error} />}
      <Button type="submit" block disabled={busy}>
        {busy ? 'Открываем…' : 'Открыть кабинет'}
      </Button>
      <p className={styles.text}>Не ваша почта? Выйдите и впишите другую.</p>
      <CabinetExit />
    </CabinetForm>
  )
}
