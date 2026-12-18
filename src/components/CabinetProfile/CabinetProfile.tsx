'use client'

import { useState } from 'react'
import { STUDENT_NEWS_LABEL } from '@/domain/student.mjs'
import { type CabinetReply, cabinetCall } from '@/lib/cabinetCall'
import { Button } from '../Button/Button'
import { CabinetCheck, CabinetForm, CabinetMessage } from '../CabinetForm/CabinetForm'
import { OrderInput } from '../OrderInput/OrderInput'

export type ProfileFields = {
  name: string
  phone: string
  city: string
  /** ГГГГ-ММ-ДД или пусто. */
  birthday: string
  news: boolean
}

/** Профиль: обязательны только фамилия и имя, остальное — по желанию. */
export function CabinetProfile({
  profile,
  disabled,
  titled = true,
}: {
  profile: ProfileFields
  disabled: boolean
  /** Заголовок над формой; в профиле его пишет строка слева. */
  titled?: boolean
}) {
  const [fields, setFields] = useState(profile)
  const [reply, setReply] = useState<CabinetReply | null>(null)
  const [busy, setBusy] = useState(false)
  const change = (patch: Partial<ProfileFields>) => {
    setFields({ ...fields, ...patch })
    setReply(null)
  }

  async function submit() {
    if (busy) return
    setBusy(true)
    setReply(await cabinetCall('profile', { action: 'profile', ...fields }))
    setBusy(false)
  }

  return (
    <CabinetForm onSubmit={submit} disabled={disabled} title={titled ? 'Обо мне' : undefined}>
      <OrderInput
        name="name"
        label="Фамилия, имя, отчество (при наличии)"
        autoComplete="name"
        value={fields.name}
        error={reply?.errors?.name}
        onChange={(event) => change({ name: event.target.value })}
      />
      <OrderInput
        name="phone"
        label="Телефон (по желанию)"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder="+7 701 123-45-67"
        hint="Чтобы связаться с вами по занятиям"
        optional
        value={fields.phone}
        error={reply?.errors?.phone}
        onChange={(event) => change({ phone: event.target.value })}
      />
      <OrderInput
        name="city"
        label="Город (по желанию)"
        autoComplete="address-level2"
        optional
        value={fields.city}
        error={reply?.errors?.city}
        onChange={(event) => change({ city: event.target.value })}
      />
      <OrderInput
        name="birthday"
        label="Дата рождения (по желанию)"
        type="date"
        autoComplete="bday"
        optional
        value={fields.birthday}
        error={reply?.errors?.birthday}
        onChange={(event) => change({ birthday: event.target.value })}
      />
      <CabinetCheck name="news" checked={fields.news} onChange={(news) => change({ news })}>
        {STUDENT_NEWS_LABEL}
      </CabinetCheck>
      {reply && !reply.errors && (
        <CabinetMessage error={reply.error} done={reply.error ? null : 'Сохранено.'} />
      )}
      <Button type="submit" disabled={busy || disabled}>
        {busy ? 'Сохраняем…' : 'Сохранить'}
      </Button>
    </CabinetForm>
  )
}
