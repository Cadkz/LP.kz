'use client'

import { useRouter } from 'next/navigation'
import { type ChangeEvent, useRef, useState } from 'react'
import { avatarFromFile } from '@/lib/avatarFile'
import { cabinetCall } from '@/lib/cabinetCall'
import { Avatar } from '../Avatar/Avatar'
import { Button } from '../Button/Button'
import { CabinetMessage } from '../CabinetForm/CabinetForm'
import styles from './CabinetPhoto.module.css'

/** Фото ученика в профиле: загрузить, заменить, убрать. Уменьшает его браузер — любой снимок подойдёт. */
export function CabinetPhoto({
  photo,
  name,
  disabled,
}: {
  photo: string | null
  name: string | null
  disabled: boolean
}) {
  const router = useRouter()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | undefined>()

  async function save(next: string | null) {
    const result = await cabinetCall('avatar', { photo: next })
    setError(result.error)
    if (!result.error) router.refresh()
  }

  async function run(action: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    setError(undefined)
    await action()
    setBusy(false)
  }

  function pick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    // Тот же файл можно выбрать ещё раз после ошибки.
    event.target.value = ''
    if (!file) return
    run(async () => {
      const next = await avatarFromFile(file).catch(() => null)
      if (next) await save(next)
      else setError('Не получилось открыть фото. Выберите другое: JPG, PNG или WebP.')
    })
  }

  return (
    <div className={styles.box}>
      <Avatar photo={photo} name={name} large />
      <div className={styles.side}>
        <div className={styles.buttons}>
          <input
            ref={input}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            hidden
            aria-label="Фото"
            onChange={pick}
          />
          <Button
            variant="outline"
            disabled={busy || disabled}
            onClick={() => input.current?.click()}
          >
            {busy ? 'Сохраняем…' : photo ? 'Заменить фото' : 'Загрузить фото'}
          </Button>
          {photo && (
            <Button
              variant="text"
              disabled={busy || disabled}
              onClick={() => run(() => save(null))}
            >
              Убрать
            </Button>
          )}
        </div>
        {error && <CabinetMessage error={error} done={null} />}
      </div>
    </div>
  )
}
