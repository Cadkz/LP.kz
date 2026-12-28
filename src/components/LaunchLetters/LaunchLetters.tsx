'use client'

import { useDocumentInfo } from '@payloadcms/ui'
import { useCallback, useEffect, useRef, useState } from 'react'
import { adminCall } from '@/lib/adminCall'
import type { LaunchLettersView } from '@/lib/changes/launchLetters'
import { LetterBox } from '../LetterBox/LetterBox'
import styles from '../OrderMoney/OrderMoney.module.css'

const URL = '/api/admin/changes'
type Reply = { view: LaunchLettersView | null; message?: string }

/** Заголовок блока: сколько людей касается перемена или что будет, если её сделать. */
function Head({ view }: { view: LaunchLettersView }) {
  const pending = view.people.filter((person) => person.pending)
  const paid = pending.filter((person) => person.held).length
  if (pending.length)
    return (
      <>
        <h3 className={styles.title}>Группа изменилась, людям ещё не сообщили</h3>
        <p>
          Касается оплативших: {paid}
          {pending.length > paid ? `, без оплаты: ${pending.length - paid}` : ''}. Сейчас:{' '}
          {view.now}. Письмо само не уйдёт — проверьте текст и отправьте.
        </p>
      </>
    )
  return (
    <>
      <h3 className={styles.title}>Записаны с оплатой: {view.held}</h3>
      <p className={styles.note}>
        {view.waiting > 0 ? `Ещё ждут без оплаты: ${view.waiting}. ` : ''}
        {view.people.length
          ? 'О последней перемене всем сообщили.'
          : 'Перенесёте даты, поменяете время или отмените группу — сохраните, и здесь появится готовое письмо этим людям. Само оно не уйдёт.'}
      </p>
    </>
  )
}

/**
 * Письма о переносе и отмене (аудит 28.12.2026, № 40) — в карточке группы и на странице «Письма о
 * переменах» (`launch`). Сохранили группу — список обновляется сам.
 */
export function LaunchLetters({ launch }: { launch?: number }) {
  const { id: documentId, data } = useDocumentInfo()
  const id = Number(launch ?? documentId)
  const saved = launch ? null : (data?.updatedAt as string | undefined)
  const [view, setView] = useState<LaunchLettersView | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ text: string; failed: boolean } | null>(null)
  // Второй клик успевает раньше, чем кнопка погаснет.
  const running = useRef(false)

  const load = useCallback(
    async (note = '') => {
      const reply = await adminCall<Reply>(URL, { action: 'launch', id, note })
      setView(reply.view)
    },
    [id],
  )

  // biome-ignore lint/correctness/useExhaustiveDependencies: saved — группу сохранили, список другой
  useEffect(() => {
    if (id) load().catch((error: Error) => setMessage({ text: error.message, failed: true }))
  }, [id, load, saved])

  async function tell(keys: string[], extra: { note?: string; skip?: boolean }) {
    if (running.current) return
    running.current = true
    setBusy(true)
    setMessage(null)
    try {
      const reply = await adminCall<Reply>(URL, {
        action: 'launch-tell',
        id,
        version: view?.version,
        keys,
        ...extra,
      })
      setView(reply.view)
      setMessage({ text: reply.message ?? 'Готово.', failed: false })
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : 'Не получилось.', failed: true })
      await load().catch(() => undefined)
    } finally {
      running.current = false
      setBusy(false)
    }
  }

  if (!id || (!view && !message)) return null
  return (
    <section className={styles.box} aria-label="Письма о переменах группы">
      {view && <Head view={view} />}
      {view && view.people.length > 0 && (
        <LetterBox
          people={view.people}
          letters={view.letters}
          mail={view.mail}
          busy={busy}
          onNote={(note) => load(note).catch(() => undefined)}
          onSend={(keys, note) => tell(keys, { note })}
          onSkip={(keys) => tell(keys, { skip: true })}
        />
      )}
      {message && (
        <p
          className={message.failed ? styles.error : styles.ok}
          role={message.failed ? 'alert' : 'status'}
        >
          {message.text}
        </p>
      )}
    </section>
  )
}
