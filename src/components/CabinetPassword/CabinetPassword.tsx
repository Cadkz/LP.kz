'use client'

import { useState } from 'react'
import { type CabinetReply, cabinetCall } from '@/lib/cabinetCall'
import { Button } from '../Button/Button'
import {
  CabinetForm,
  CabinetMessage,
  cabinetFormStyles as styles,
} from '../CabinetForm/CabinetForm'
import { PasswordInput } from '../PasswordInput/PasswordInput'

type Props = {
  email: string
  /** Пароль уже был: для смены нужен нынешний. Не было (входили по коду) — сразу новый. */
  hasPassword: boolean
  disabled: boolean
  /** Заголовок над формой; в профиле его пишет строка слева. */
  titled?: boolean
}

/** Сменить пароль. Прежние входы на других компьютерах после смены закрываются. */
export function CabinetPassword({ email, hasPassword, disabled, titled = true }: Props) {
  const [current, setCurrent] = useState('')
  const [password, setPassword] = useState('')
  const [reply, setReply] = useState<CabinetReply>({})
  const [done, setDone] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit() {
    if (busy) return
    setBusy(true)
    setDone(null)
    const result = await cabinetCall('profile', { action: 'password', current, password })
    setBusy(false)
    setReply(result)
    if (result.error) return
    setCurrent('')
    setPassword('')
    setDone('Пароль сохранён. На других компьютерах и телефонах нужно будет войти заново.')
  }

  return (
    <CabinetForm onSubmit={submit} disabled={disabled} title={titled ? 'Пароль' : undefined}>
      <p className={styles.text}>
        {hasPassword
          ? 'Входите с почтой и паролем. Хотите другой пароль — впишите нынешний и новый.'
          : 'Пароля пока нет — придумайте его, чтобы входить без кода из письма.'}{' '}
        Кабинет открыт не больше чем на двух устройствах: войдёте на третьем — на самом давнем
        закроется.
      </p>
      <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
      {hasPassword && (
        <PasswordInput
          id="current"
          label="Нынешний пароль"
          autoComplete="current-password"
          value={current}
          error={reply.errors?.current}
          onChange={(value) => {
            setCurrent(value)
            setReply({})
          }}
        />
      )}
      <PasswordInput
        id="new-password"
        label="Новый пароль"
        hint="Не короче 8 знаков."
        autoComplete="new-password"
        value={password}
        error={reply.errors?.password}
        onChange={(value) => {
          setPassword(value)
          setReply({})
        }}
      />
      <CabinetMessage error={reply.errors ? null : reply.error} done={done} />
      <Button type="submit" variant="outline" disabled={busy || !password}>
        {busy ? 'Сохраняем…' : 'Сохранить пароль'}
      </Button>
    </CabinetForm>
  )
}
