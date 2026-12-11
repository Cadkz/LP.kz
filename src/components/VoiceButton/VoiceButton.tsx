'use client'

import { LoaderCircle, Mic, Square } from 'lucide-react'
import type { VoiceState } from '@/lib/voice/useVoiceRecorder'
import styles from './VoiceButton.module.css'

type Props = {
  state: VoiceState
  onClick: () => void
}

/**
 * Кнопка микрофона в поле чата: нажать — говорить, нажать ещё раз — закончить. Пока идёт запись,
 * вокруг расходится кольцо; пока сервер расшифровывает — крутится значок ожидания.
 */
export function VoiceButton({ state, onClick }: Props) {
  const recording = state === 'recording'
  const busy = state === 'starting' || state === 'sending'
  const label = recording
    ? 'Закончить запись'
    : state === 'sending'
      ? 'Распознаю речь…'
      : 'Сказать голосом'
  const Icon = recording ? Square : busy ? LoaderCircle : Mic

  return (
    <button
      type="button"
      className={`${styles.button} ${recording ? styles.recording : ''} ${busy ? styles.busy : ''}`}
      onClick={onClick}
      disabled={busy}
      aria-label={label}
      aria-pressed={recording}
      title={label}
    >
      <Icon size={20} strokeWidth={1.75} aria-hidden="true" className={styles.icon} />
    </button>
  )
}
