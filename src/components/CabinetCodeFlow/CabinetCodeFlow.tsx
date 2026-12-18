'use client'

import { type FormEvent, useEffect, useRef, useState } from 'react'
import { type CabinetReply, cabinetCall } from '@/lib/cabinetCall'
import { Button } from '../Button/Button'
import { CabinetTestCode } from '../CabinetForm/CabinetForm'
import loginStyles from '../CabinetLogin/CabinetLogin.module.css'
import { PasswordInput } from '../PasswordInput/PasswordInput'
import { requestFieldStyles as field, RequestField } from '../RequestField/RequestField'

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

type Props = {
  /** signup — регистрация (дальше ФИО и пароль), reset — «Забыли пароль?» (код и новый пароль). */
  purpose: 'signup' | 'reset'
  email: string
  onEmail: (email: string) => void
  onBack: () => void
  phone: { label: string; href: string } | null
}

const TEXT = {
  signup: {
    lead: 'Впишите почту — пришлём на неё код из 6 цифр, чтобы убедиться, что почта ваша. Уже записаны на курс? Впишите почту, которую указали при записи: курс появится в кабинете.',
    go: 'Продолжить',
  },
  reset: {
    lead: 'Впишите почту, с которой входите в кабинет, — пришлём код из 6 цифр. С ним зададите новый пароль.',
    go: 'Сохранить пароль и войти',
  },
}

/** Код на почту: регистрация или новый пароль. Ошибки — обычным кеглем: их читают люди в возрасте. */
export function CabinetCodeFlow({ purpose, email, onEmail, onBack, phone }: Props) {
  const [sent, setSent] = useState(false)
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [reply, setReply] = useState<CabinetReply>({})
  const [busy, setBusy] = useState(false)
  const pause = usePause()
  const codeInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (sent) codeInput.current?.focus()
  }, [sent])

  async function send() {
    setBusy(true)
    setReply({})
    const result = await cabinetCall('login', { step: 'send', email, purpose })
    setBusy(false)
    if (result.error) return setReply(result)
    setReply({ testCode: result.testCode })
    setSent(true)
    setCode('')
    pause.start()
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    if (!sent) return send()
    setBusy(true)
    setReply({ testCode: reply.testCode })
    const body =
      purpose === 'reset'
        ? { step: 'reset', email, code, password }
        : { step: 'check', email, code }
    const result = await cabinetCall('login', body)
    if (!result.error) return window.location.assign('/cabinet')
    setBusy(false)
    setReply({ ...result, testCode: reply.testCode })
  }

  const problem = reply.error && !reply.errors && (
    <p className={loginStyles.error} role="alert">
      {reply.error}
    </p>
  )
  const codeReady = code.replace(/\D/g, '').length === 6

  if (!sent)
    return (
      <form className={loginStyles.form} onSubmit={submit} noValidate>
        <p className={loginStyles.sent}>{TEXT[purpose].lead}</p>
        <RequestField id="cabinet-email" label="Ваша почта">
          <input
            id="cabinet-email"
            className={field.input}
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="name@mail.kz"
            value={email}
            aria-invalid={Boolean(reply.error)}
            onChange={(event) => onEmail(event.target.value)}
          />
        </RequestField>
        {problem}
        <Button type="submit" block disabled={busy || !email.trim()}>
          {busy ? 'Отправляем…' : 'Получить код'}
        </Button>
        <Button variant="text" onClick={onBack}>
          Вернуться ко входу
        </Button>
      </form>
    )

  return (
    <form className={loginStyles.form} onSubmit={submit} noValidate>
      <p className={loginStyles.sent} role="status">
        Отправили код на <strong>{email.trim()}</strong>. Откройте письмо и впишите 6 цифр.
      </p>
      <CabinetTestCode code={reply.testCode ?? null} />
      <RequestField id="cabinet-code" label="Код из письма">
        <input
          ref={codeInput}
          id="cabinet-code"
          className={`${field.input} ${loginStyles.code}`}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={10}
          value={code}
          aria-invalid={Boolean(reply.error && !reply.errors)}
          onChange={(event) => setCode(event.target.value.replace(/[^\d\s-]/g, ''))}
        />
      </RequestField>
      {purpose === 'reset' && (
        <PasswordInput
          id="cabinet-new-password"
          label="Новый пароль"
          hint="Не короче 8 знаков. Запишите его или сохраните в браузере."
          autoComplete="new-password"
          value={password}
          error={reply.errors?.password}
          onChange={(value) => {
            setPassword(value)
            setReply({ testCode: reply.testCode })
          }}
        />
      )}
      {problem}
      <Button
        type="submit"
        block
        disabled={busy || !codeReady || (purpose === 'reset' && !password)}
      >
        {busy ? 'Проверяем…' : TEXT[purpose].go}
      </Button>
      <div className={loginStyles.actions}>
        <Button variant="text" onClick={send} disabled={busy || pause.left > 0}>
          {pause.left > 0 ? `Прислать ещё раз через ${pause.left} с` : 'Прислать код ещё раз'}
        </Button>
        <Button
          variant="text"
          onClick={() => {
            setSent(false)
            setReply({})
          }}
        >
          Другая почта
        </Button>
      </div>
      <div className={loginStyles.help}>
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
    </form>
  )
}
