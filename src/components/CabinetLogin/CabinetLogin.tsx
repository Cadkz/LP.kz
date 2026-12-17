'use client'

import { type FormEvent, useEffect, useRef, useState } from 'react'
import { cabinetCall } from '@/lib/cabinetCall'
import { Button } from '../Button/Button'
import { CabinetTestCode } from '../CabinetForm/CabinetForm'
import { requestFieldStyles as field, RequestField } from '../RequestField/RequestField'
import styles from './CabinetLogin.module.css'

const PAUSE_S = 60

/** Секунды до нового письма: кнопка «Прислать ещё раз» ждёт минуту. */
function usePause() {
  const [left, setLeft] = useState(0)
  useEffect(() => {
    if (left <= 0) return
    const timer = setTimeout(() => setLeft(left - 1), 1000)
    return () => clearTimeout(timer)
  }, [left])
  return { left, start: () => setLeft(PAUSE_S) }
}

/** Вход и регистрация в два шага: почта → код из письма. Без паролей; новые дальше пишут ФИО. */
export function CabinetLogin({ phone }: { phone: { label: string; href: string } | null }) {
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [testCode, setTestCode] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const pause = usePause()
  const codeInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (step === 'code') codeInput.current?.focus()
  }, [step])

  async function run(body: Record<string, string>, done: () => void) {
    setBusy(true)
    setError(null)
    const result = await cabinetCall('login', body)
    setBusy(false)
    if (result.error) return setError(result.error)
    setTestCode(result.testCode ?? null)
    done()
  }

  const send = () =>
    run({ step: 'send', email }, () => {
      setStep('code')
      setCode('')
      pause.start()
    })

  function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    if (step === 'email') send()
    else run({ step: 'check', email, code }, () => window.location.assign('/cabinet'))
  }

  // Ошибка — обычным кеглем, а не мелкой строкой под полем: её читают люди в возрасте.
  const problem = error && (
    <p className={styles.error} role="alert">
      {error}
    </p>
  )

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      {step === 'email' ? (
        <>
          <p className={styles.sent}>
            Впишите почту — пришлём код из 6 цифр, пароль не нужен. Уже записаны на курс? Впишите
            почту, которую указали при записи.
          </p>
          <RequestField id="cabinet-email" label="Ваша почта">
            <input
              id="cabinet-email"
              className={field.input}
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="name@mail.kz"
              value={email}
              aria-invalid={Boolean(error)}
              onChange={(event) => setEmail(event.target.value)}
            />
          </RequestField>
          {problem}
          <Button type="submit" block disabled={busy || !email.trim()}>
            {busy ? 'Отправляем…' : 'Получить код'}
          </Button>
        </>
      ) : (
        <>
          <p className={styles.sent} role="status">
            Отправили код на <strong>{email.trim()}</strong>. Откройте письмо и впишите 6 цифр.
          </p>
          <CabinetTestCode code={testCode} />
          <RequestField id="cabinet-code" label="Код из письма">
            <input
              ref={codeInput}
              id="cabinet-code"
              className={`${field.input} ${styles.code}`}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={10}
              value={code}
              aria-invalid={Boolean(error)}
              onChange={(event) => setCode(event.target.value.replace(/[^\d\s-]/g, ''))}
            />
          </RequestField>
          {problem}
          <Button type="submit" block disabled={busy || code.replace(/\D/g, '').length !== 6}>
            {busy ? 'Проверяем…' : 'Войти'}
          </Button>
          <div className={styles.actions}>
            <Button variant="text" onClick={send} disabled={busy || pause.left > 0}>
              {pause.left > 0 ? `Прислать ещё раз через ${pause.left} с` : 'Прислать код ещё раз'}
            </Button>
            <Button
              variant="text"
              onClick={() => {
                setStep('email')
                setError(null)
              }}
            >
              Другая почта
            </Button>
          </div>
          <div className={styles.help}>
            <p>Письма нет?</p>
            <ul>
              <li>Подождите пару минут и проверьте папку «Спам».</li>
              <li>Проверьте, нет ли в адресе опечатки.</li>
              {phone && (
                <li>
                  Позвоните нам: <a href={phone.href}>{phone.label}</a> — проверим вашу почту.
                </li>
              )}
            </ul>
          </div>
        </>
      )}
    </form>
  )
}
