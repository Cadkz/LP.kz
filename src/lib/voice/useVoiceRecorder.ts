'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { RECORDING_TYPES, VOICE_LIMITS } from '@/domain/voiceInput.mjs'

/** Адрес расшифровки на сервере сайта (src/app/api/voice/route.ts). */
const ENDPOINT = '/api/voice'

export type VoiceState = 'idle' | 'starting' | 'recording' | 'sending'
/**
 * Что пошло не так — показываем человеку словами (VoiceStatus):
 * denied — браузер не дал микрофон; nomic — микрофона нет; short — слишком короткая запись;
 * empty — речь не расслышана; busy — слишком много записей подряд; failed — сбой расшифровки.
 */
export type VoiceError = 'denied' | 'nomic' | 'short' | 'empty' | 'busy' | 'failed'

type Options = {
  /** Язык интерфейса: подсказка модели на нём же. */
  lang: string
  /** Готовый текст — в поле ввода. Сам ничего не отправляет. */
  onText: (text: string) => void
}

/** Умеет ли браузер записывать звук (нужны HTTPS, getUserMedia и MediaRecorder). */
function canRecord() {
  return (
    typeof window !== 'undefined' &&
    window.isSecureContext &&
    typeof MediaRecorder !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia)
  )
}

function pickType() {
  return RECORDING_TYPES.find((type) => MediaRecorder.isTypeSupported(type)) ?? ''
}

function micError(error: unknown): VoiceError {
  const name = error instanceof DOMException ? error.name : ''
  return name === 'NotFoundError' || name === 'OverconstrainedError' ? 'nomic' : 'denied'
}

/**
 * Запись голоса в браузере и расшифровка на сервере. Нажали — пишем (до минуты), нажали ещё раз —
 * отправляем на сервер и отдаём текст в onText. Запись живёт только в памяти вкладки и уходит
 * один раз на сервер; микрофон отпускаем сразу после остановки.
 */
export function useVoiceRecorder({ lang, onText }: Options) {
  const [supported, setSupported] = useState(false)
  const [state, setState] = useState<VoiceState>('idle')
  const [seconds, setSeconds] = useState(0)
  const [error, setError] = useState<VoiceError | null>(null)
  const recorder = useRef<MediaRecorder | null>(null)
  const stream = useRef<MediaStream | null>(null)
  const chunks = useRef<Blob[]>([])
  const startedAt = useRef(0)
  const cancelled = useRef(false)
  const timer = useRef<ReturnType<typeof setInterval>>(undefined)
  const request = useRef<AbortController | null>(null)
  const textHandler = useRef(onText)
  textHandler.current = onText
  const langRef = useRef(lang)
  langRef.current = lang

  // Проверка — только в браузере: на сервере кнопки нет, после загрузки она появляется.
  useEffect(() => setSupported(canRecord()), [])

  const release = useCallback(() => {
    clearInterval(timer.current)
    for (const track of stream.current?.getTracks() ?? []) track.stop()
    stream.current = null
    recorder.current = null
  }, [])

  const upload = useCallback(async (blob: Blob) => {
    setState('sending')
    const controller = new AbortController()
    request.current = controller
    const body = new FormData()
    body.append('audio', blob, 'voice')
    body.append('lang', langRef.current)
    try {
      const response = await fetch(ENDPOINT, {
        method: 'POST',
        body,
        signal: controller.signal,
      })
      const data: { status?: string; text?: string } = await response.json().catch(() => ({}))
      if (response.status === 429) setError('busy')
      else if (!response.ok) setError('failed')
      else if (data.status === 'ok' && data.text) textHandler.current(data.text)
      else setError('empty')
    } catch {
      if (!controller.signal.aborted) setError('failed')
    } finally {
      if (request.current === controller) request.current = null
      if (!controller.signal.aborted) setState('idle')
    }
  }, [])

  const stop = useCallback(() => {
    if (recorder.current?.state === 'recording') recorder.current.stop()
  }, [])

  const start = useCallback(async () => {
    setError(null)
    setSeconds(0)
    setState('starting')
    cancelled.current = false
    let media: MediaStream
    try {
      media = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
      })
    } catch (reason) {
      setError(micError(reason))
      setState('idle')
      return
    }
    // Пока браузер спрашивал разрешение, окно закрыли или нажали «Отмена».
    if (cancelled.current) {
      for (const track of media.getTracks()) track.stop()
      setState('idle')
      return
    }
    const type = pickType()
    const rec = new MediaRecorder(media, {
      ...(type ? { mimeType: type } : {}),
      audioBitsPerSecond: VOICE_LIMITS.bitsPerSecond,
    })
    stream.current = media
    recorder.current = rec
    chunks.current = []
    rec.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.current.push(event.data)
    }
    rec.onstop = () => {
      const duration = Date.now() - startedAt.current
      release()
      if (cancelled.current) {
        setState('idle')
        return
      }
      if (duration < VOICE_LIMITS.minMs) {
        setError('short')
        setState('idle')
        return
      }
      void upload(new Blob(chunks.current, { type: rec.mimeType || type }))
      chunks.current = []
    }
    rec.start()
    startedAt.current = Date.now()
    setState('recording')
    timer.current = setInterval(() => {
      const elapsed = (Date.now() - startedAt.current) / 1000
      setSeconds(elapsed)
      // Минута вышла — останавливаем сами и расшифровываем то, что есть.
      if (elapsed >= VOICE_LIMITS.maxSeconds && rec.state === 'recording') rec.stop()
    }, 250)
  }, [release, upload])

  /** Отменить: запись выбросить, расшифровку не ждать. */
  const cancel = useCallback(() => {
    cancelled.current = true
    request.current?.abort()
    request.current = null
    if (recorder.current?.state === 'recording') recorder.current.stop()
    else release()
    setState('idle')
  }, [release])

  /** Одна кнопка: не пишем — начать, пишем — закончить и расшифровать. */
  const toggle = useCallback(() => {
    if (state === 'recording') stop()
    else if (state === 'idle') void start()
  }, [state, start, stop])

  // Окно чата закрыли — микрофон и запрос не оставляем висеть.
  useEffect(
    () => () => {
      cancelled.current = true
      request.current?.abort()
      if (recorder.current?.state === 'recording') recorder.current.stop()
      clearInterval(timer.current)
      for (const track of stream.current?.getTracks() ?? []) track.stop()
    },
    [],
  )

  return {
    supported,
    state,
    seconds,
    error,
    toggle,
    cancel,
    dismiss: () => setError(null),
  }
}
