'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { type CabinetReply, cabinetCall } from '@/lib/cabinetCall'
import { Button } from '../Button/Button'
import {
  CabinetForm,
  CabinetMessage,
  CabinetTestCode,
  cabinetFormStyles as styles,
} from '../CabinetForm/CabinetForm'
import { OrderInput } from '../OrderInput/OrderInput'

/** Почты ученика и «Добавить почту»: код на неё доказывает, что она его, — курсы с неё появятся здесь. */
export function CabinetEmails({
  emails,
  disabled,
  titled = true,
}: {
  emails: string[]
  disabled: boolean
  /** Заголовок над формой; в профиле его пишет строка слева. */
  titled?: boolean
}) {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [reply, setReply] = useState<CabinetReply>({})
  const [done, setDone] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit() {
    if (busy) return
    setBusy(true)
    setDone(null)
    const result = await cabinetCall(
      'profile',
      sent ? { action: 'email-add', email, code } : { action: 'email-send', email },
    )
    setBusy(false)
    if (result.error) return setReply({ ...reply, error: result.error })
    setReply(result)
    if (!sent) return setSent(true)
    setDone(`Почта ${email.trim()} добавлена. Курсы и заказы с неё — в вашем кабинете.`)
    setSent(false)
    setEmail('')
    setCode('')
    router.refresh()
  }

  return (
    <CabinetForm onSubmit={submit} disabled={disabled} title={titled ? 'Мои почты' : undefined}>
      <p className={styles.text}>
        Покупали курс с другой почты или вас записал работодатель? Добавьте ту почту — курс появится
        в кабинете.
      </p>
      <ul className={styles.emails}>
        {emails.map((item) => (
          <li key={item}>
            <strong>{item}</strong>
          </li>
        ))}
      </ul>
      {sent ? (
        <>
          <p className={styles.text} role="status">
            Отправили код на <strong>{email.trim()}</strong>. Откройте письмо и впишите 6 цифр.
          </p>
          <CabinetTestCode code={reply.testCode ?? null} />
          <OrderInput
            name="code"
            label="Код из письма"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={10}
            value={code}
            onChange={(event) => setCode(event.target.value)}
          />
        </>
      ) : (
        <OrderInput
          name="email"
          label="Ещё одна почта"
          type="email"
          inputMode="email"
          autoComplete="off"
          placeholder="name@mail.kz"
          optional
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      )}
      <CabinetMessage error={reply.error} done={done} />
      <Button type="submit" variant="outline" disabled={busy || disabled || !email.trim()}>
        {sent ? 'Подтвердить почту' : 'Получить код'}
      </Button>
      {sent && (
        <Button
          variant="text"
          onClick={() => {
            setSent(false)
            setReply({})
          }}
        >
          Другая почта
        </Button>
      )}
    </CabinetForm>
  )
}
