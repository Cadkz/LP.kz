'use client'

import { X } from 'lucide-react'
import { formatSeconds, VOICE_LIMITS } from '@/domain/voiceInput.mjs'
import type { VoiceError, VoiceState } from '@/lib/voice/useVoiceRecorder'
import styles from './VoiceStatus.module.css'

type Props = {
  state: VoiceState
  seconds: number
  error: VoiceError | null
  onCancel: () => void
  onDismiss: () => void
}

const ERRORS: Record<VoiceError, string> = {
  denied: 'Нет доступа к микрофону. Разрешите его в настройках браузера или напишите текстом.',
  nomic: 'Микрофон не найден. Напишите вопрос текстом.',
  short: 'Слишком коротко. Нажмите на микрофон, скажите вопрос и нажмите ещё раз.',
  empty: 'Речь не распознана. Попробуйте ещё раз ближе к микрофону.',
  busy: 'Слишком много записей подряд. Подождите минуту или напишите текстом.',
  failed: 'Не получилось распознать речь. Попробуйте ещё раз или напишите текстом.',
}

/** Идёт ли что-то с голосом: тогда строка состояния заменяет «Передать менеджеру». */
export function voiceActive(state: VoiceState, error: VoiceError | null) {
  return state !== 'idle' || error !== null
}

/**
 * Строка под полем чата: сколько идёт запись и «Отмена», потом «Распознаю речь…», а если не
 * вышло — почему, нейтральным текстом. Экранные дикторы читают изменения сами (aria-live).
 */
export function VoiceStatus({ state, seconds, error, onCancel, onDismiss }: Props) {
  if (state === 'idle' && error)
    return (
      <p className={styles.status} role="status">
        <span className={styles.error}>{ERRORS[error]}</span>
        <button type="button" className={styles.close} onClick={onDismiss} aria-label="Закрыть">
          <X size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </p>
    )

  const text =
    state === 'recording'
      ? `Запись ${formatSeconds(seconds)} из ${formatSeconds(VOICE_LIMITS.maxSeconds)}`
      : state === 'starting'
        ? 'Включаю микрофон…'
        : 'Распознаю речь…'

  return (
    <p className={styles.status} role="status">
      <span className={styles.text}>
        {state === 'recording' && <span className={styles.dot} aria-hidden="true" />}
        {text}
      </span>
      <button type="button" className={styles.cancel} onClick={onCancel}>
        Отмена
      </button>
    </p>
  )
}
