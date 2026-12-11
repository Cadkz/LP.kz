'use client'

import { ArrowUp, Headset } from 'lucide-react'
import { type FormEvent, type KeyboardEvent, useId, useRef, useState } from 'react'
import { ASSISTANT_LIMITS } from '@/domain/assistant.mjs'
import { appendSpoken } from '@/domain/voiceInput.mjs'
import { useVoiceRecorder } from '@/lib/voice/useVoiceRecorder'
import { VoiceButton } from '../VoiceButton/VoiceButton'
import { VoiceStatus, voiceActive } from '../VoiceStatus/VoiceStatus'
import styles from './AssistantComposer.module.css'

type Props = {
  disabled: boolean
  /** Голосовой ввод включён на сервере (есть ключ OpenAI): показываем микрофон. */
  voice?: boolean
  onSend: (text: string) => void
  onHandoff: () => void
}

/** Сколько знаков осталось — показываем только у самого края лимита. */
const WARN_AT = ASSISTANT_LIMITS.messageChars - 100

/**
 * Поле вопроса: Enter — отправить, Shift+Enter — новая строка. Пока Лайни отвечает, отправить
 * нельзя, но печатать можно. Под полем — «Передать менеджеру». Микрофон: сказанное становится
 * текстом в поле, человек проверяет его и отправляет сам.
 */
export function AssistantComposer({ disabled, voice: voiceOn = false, onSend, onHandoff }: Props) {
  const [text, setText] = useState('')
  const field = useRef<HTMLTextAreaElement>(null)
  const fieldId = useId()
  const counterId = useId()
  const empty = !text.trim()
  const voice = useVoiceRecorder({
    lang: 'ru',
    onText: (spoken) => {
      const next = appendSpoken(text, spoken, ASSISTANT_LIMITS.messageChars)
      setText(next)
      // Курсор в конец: можно сразу поправить слово или нажать Enter.
      requestAnimationFrame(() => {
        field.current?.focus()
        field.current?.setSelectionRange(next.length, next.length)
      })
    },
  })
  const showVoice = voiceOn && voice.supported
  const voiceBusy = showVoice && voiceActive(voice.state, voice.error)

  function submit(event?: FormEvent) {
    event?.preventDefault()
    if (disabled || empty) return
    onSend(text)
    setText('')
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) submit(event)
  }

  return (
    <form className={styles.composer} onSubmit={submit}>
      <div className={styles.row}>
        <label htmlFor={fieldId} className="visually-hidden">
          Ваш вопрос Лайни
        </label>
        <textarea
          ref={field}
          id={fieldId}
          className={styles.field}
          rows={2}
          maxLength={ASSISTANT_LIMITS.messageChars}
          placeholder="Например, хочу освоить Revit с нуля"
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={onKeyDown}
          aria-describedby={text.length > WARN_AT ? counterId : undefined}
        />
        {showVoice && <VoiceButton state={voice.state} onClick={voice.toggle} />}
        <button
          type="submit"
          className={styles.send}
          disabled={disabled || empty}
          aria-label="Отправить"
        >
          <ArrowUp size={20} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
      <div className={styles.bottom}>
        {voiceBusy && (
          <VoiceStatus
            state={voice.state}
            seconds={voice.seconds}
            error={voice.error}
            onCancel={voice.cancel}
            onDismiss={voice.dismiss}
          />
        )}
        {!voiceBusy && (
          <button type="button" className={styles.handoff} onClick={onHandoff}>
            <Headset size={16} strokeWidth={1.75} aria-hidden="true" />
            Передать менеджеру
          </button>
        )}
        {text.length > WARN_AT && !voiceBusy && (
          <span id={counterId} className={styles.counter}>
            Осталось знаков: {ASSISTANT_LIMITS.messageChars - text.length}
          </span>
        )}
      </div>
    </form>
  )
}
