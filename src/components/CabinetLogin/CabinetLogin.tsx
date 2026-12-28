'use client'

import { type FormEvent, useEffect, useState } from 'react'
import { cabinetCall } from '@/lib/cabinetCall'
import { readCodeStep } from '@/lib/cabinetStep'
import { Button } from '../Button/Button'
import { CabinetCodeFlow } from '../CabinetCodeFlow/CabinetCodeFlow'
import { PasswordInput } from '../PasswordInput/PasswordInput'
import { requestFieldStyles as field, RequestField } from '../RequestField/RequestField'
import styles from './CabinetLogin.module.css'

type Mode = 'login' | 'signup' | 'reset'

/**
 * Вход в кабинет (18.12.2026): почта и пароль. Рядом — «Забыли пароль?» (код на почту и новый
 * пароль) и регистрация (код на почту, потом ФИО и пароль). Почта переходит между ними.
 */
export function CabinetLogin({ phone }: { phone: { label: string; href: string } | null }) {
  const [mode, setMode] = useState<Mode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [sentAt, setSentAt] = useState<number | null>(null)

  // Страница обновилась, пока человек искал письмо, — возвращаем к вводу кода.
  useEffect(() => {
    const step = readCodeStep()
    if (!step) return
    setEmail(step.email)
    setSentAt(step.at)
    setMode(step.purpose)
  }, [])

  function go(next: Mode) {
    setMode(next)
    setSentAt(null)
    setError(null)
    setPassword('')
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    const result = await cabinetCall('login', { step: 'password', email, password })
    if (!result.error) return window.location.assign('/cabinet')
    setBusy(false)
    setError(result.error)
  }

  if (mode !== 'login')
    return (
      <CabinetCodeFlow
        key={mode}
        purpose={mode}
        email={email}
        onEmail={setEmail}
        onBack={() => go('login')}
        sentAt={sentAt}
        phone={phone}
      />
    )

  return (
    <div className={styles.form}>
      <form className={styles.fields} onSubmit={submit} noValidate>
        <RequestField id="cabinet-email" label="Почта">
          <input
            id="cabinet-email"
            className={field.input}
            type="email"
            inputMode="email"
            autoComplete="username"
            placeholder="name@mail.kz"
            value={email}
            aria-invalid={Boolean(error)}
            onChange={(event) => setEmail(event.target.value)}
          />
        </RequestField>
        <PasswordInput
          id="cabinet-password"
          label="Пароль"
          autoComplete="current-password"
          required={false}
          value={password}
          onChange={setPassword}
        />
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        <Button type="submit" block disabled={busy || !email.trim() || !password}>
          {busy ? 'Входим…' : 'Войти'}
        </Button>
        <Button variant="text" onClick={() => go('reset')}>
          Забыли пароль?
        </Button>
      </form>
      <div className={styles.join}>
        <p className={styles.joinTitle}>Впервые на сайте?</p>
        <p className={styles.sent}>
          Учились у нас или записаны на курс — зарегистрируйтесь с той же почтой: курсы появятся в
          кабинете сами.
        </p>
        <Button variant="outline" block onClick={() => go('signup')}>
          Зарегистрироваться
        </Button>
      </div>
    </div>
  )
}
