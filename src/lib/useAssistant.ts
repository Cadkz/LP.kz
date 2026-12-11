'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { ASSISTANT_LIMITS, type AssistantCard } from '@/domain/assistant.mjs'
import { readPage } from './pageContext'

/** Лайни подготовила передачу менеджеру: имя и телефон — в форму, остальное — списком. */
export type HandoffPrefill = {
  name: string
  phone: string
  details: { title: string; value: string }[]
}

export type ChatMessage = {
  role: 'user' | 'assistant'
  content: string
  cards?: AssistantCard[]
  /** Кнопки быстрых ответов под уточняющим вопросом: нажатие отправляет текст кнопки. */
  replies?: string[]
  handoff?: HandoffPrefill
  /** Клиент попросил связи: окно само открыло форму передачи менеджеру. */
  form?: boolean
}

type Stored = { id: string; messages: ChatMessage[] }

/** Разговор живёт до закрытия вкладки: переход по страницам и обновление его не теряют. */
const STORAGE_KEY = 'lp-assistant'

function readStored(): Stored | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    const value: unknown = raw ? JSON.parse(raw) : null
    if (value && typeof value === 'object' && 'id' in value && 'messages' in value) {
      const { id, messages } = value as Stored
      if (typeof id === 'string' && Array.isArray(messages)) return { id, messages }
    }
  } catch {
    // Хранилище недоступно (приватный режим) — разговор просто начнётся заново.
  }
  return null
}

function writeStored(value: Stored) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(value))
  } catch {
    // Не сохранилось — не страшно: разговор есть на сервере и в окне.
  }
}

/** Ответ Лайни с сервера — сообщением чата. */
function lainiMessage(result: Record<string, unknown>): ChatMessage {
  const replies = Array.isArray(result.replies)
    ? result.replies.filter((r): r is string => typeof r === 'string')
    : []
  return {
    role: 'assistant',
    content: String(result.reply),
    cards: Array.isArray(result.cards) ? (result.cards as AssistantCard[]) : [],
    ...(replies.length ? { replies } : {}),
    ...(result.handoff ? { handoff: result.handoff as HandoffPrefill } : {}),
    ...(result.form === true ? { form: true } : {}),
  }
}

const FAILED =
  'Не получилось выполнить действие. Попробуйте ещё раз или передайте вопрос менеджеру.'

/** Вопрос Лайни и что показать в ответ: её ответ или ошибку. */
async function postQuestion(conversationId: string, message: string) {
  try {
    const response = await fetch('/api/assistant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ conversationId, message, page: readPage() }),
    })
    const result = (await response.json()) as Record<string, unknown>
    if (response.ok && typeof result.reply === 'string') return { message: lainiMessage(result) }
    return { error: typeof result.error === 'string' && result.error ? result.error : FAILED }
  } catch {
    return { error: 'Нет связи с сервером. Проверьте интернет и попробуйте ещё раз.' }
  }
}

/**
 * Состояние чата с Лайни: сообщения, ожидание ответа, ошибка. История — на сервере, здесь копия
 * для показа. Новый вопрос нельзя отправить, пока Лайни отвечает на прошлый.
 */
export function useAssistant() {
  const [conversationId, setConversationId] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [waiting, setWaiting] = useState(false)
  const [error, setError] = useState('')
  const lastQuestion = useRef('')

  useEffect(() => {
    const stored = readStored()
    setConversationId(stored?.id ?? crypto.randomUUID())
    if (stored) setMessages(stored.messages)
  }, [])

  useEffect(() => {
    if (conversationId) writeStored({ id: conversationId, messages })
  }, [conversationId, messages])

  const send = useCallback(
    async (text: string, retry = false) => {
      const message = text.trim()
      if (!message || waiting || !conversationId) return
      if (message.length > ASSISTANT_LIMITS.messageChars) {
        setError(`Сообщение длиннее ${ASSISTANT_LIMITS.messageChars} знаков — сократите его`)
        return
      }
      lastQuestion.current = message
      setError('')
      if (!retry) setMessages((list) => [...list, { role: 'user', content: message }])
      setWaiting(true)
      const outcome = await postQuestion(conversationId, message)
      setWaiting(false)
      const answer = outcome.message
      if (answer) setMessages((list) => [...list, answer])
      if (outcome.error) setError(outcome.error)
    },
    [conversationId, waiting],
  )

  const retry = useCallback(() => send(lastQuestion.current, true), [send])

  /** Новый разговор: прежний остаётся на сервере (и в лиде, если его передали менеджеру). */
  const restart = useCallback(() => {
    setConversationId(crypto.randomUUID())
    setMessages([])
    setError('')
  }, [])

  return { conversationId, messages, waiting, error, send, retry, restart }
}
