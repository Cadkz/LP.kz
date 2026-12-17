'use client'

import { useState } from 'react'
import { type CabinetReply, cabinetCall } from '@/lib/cabinetCall'
import { Button } from '../Button/Button'
import {
  CabinetForm,
  CabinetMessage,
  cabinetFormStyles as styles,
} from '../CabinetForm/CabinetForm'
import { OrderInput } from '../OrderInput/OrderInput'

type Props = { member: number; name: string; confirmed: boolean; disabled: boolean }

/** ФИО для сертификата: ученик проверяет сам, пока сертификат не выдан. */
export function CabinetCertificateName({ member, name: known, confirmed, disabled }: Props) {
  const [name, setName] = useState(known)
  const [saved, setSaved] = useState(confirmed)
  const [reply, setReply] = useState<CabinetReply>({})
  const [busy, setBusy] = useState(false)

  async function submit() {
    if (busy) return
    setBusy(true)
    const result = await cabinetCall('profile', { action: 'certificate-name', member, name })
    setBusy(false)
    setReply(result)
    if (!result.error) setSaved(true)
  }

  if (saved)
    return (
      <div>
        <p className={styles.text} role="status">
          В сертификате будет написано: <strong>{name}</strong>
        </p>
        <Button variant="text" disabled={disabled} onClick={() => setSaved(false)}>
          Исправить
        </Button>
      </div>
    )
  return (
    <CabinetForm onSubmit={submit} disabled={disabled} title="Проверьте имя для сертификата">
      <OrderInput
        name="certificate-name"
        label="Фамилия, имя, отчество (при наличии)"
        hint="Как в удостоверении. После выдачи исправить сможет только сотрудник центра"
        value={name}
        error={reply.errors?.name}
        onChange={(event) => setName(event.target.value)}
      />
      {!reply.errors && <CabinetMessage error={reply.error} />}
      <Button type="submit" disabled={busy || disabled}>
        {busy ? 'Сохраняем…' : 'Всё верно'}
      </Button>
    </CabinetForm>
  )
}
