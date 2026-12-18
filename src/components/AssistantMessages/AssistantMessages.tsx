'use client'

import { ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import {
  ASSISTANT_GREETING_GRUMPY,
  type AssistantCard,
  hasPrice,
  pageGreeting,
} from '@/domain/assistant.mjs'
import { usePageContext } from '@/lib/pageContext'
import type { HandoffPrefill, useAssistant } from '@/lib/useAssistant'
import { AssistantReplyActions } from '../AssistantReplyActions/AssistantReplyActions'
import { Button } from '../Button/Button'
import { Mascot } from '../Mascot/Mascot'
import styles from './AssistantMessages.module.css'

type Props = {
  chat: ReturnType<typeof useAssistant>
  /** Чат часто дёргали: Лайни недовольная и приветствие другое (только пока разговора нет). */
  grumpy: boolean
  /** Открыть форму передачи менеджеру; prefill — данные, которые собрала Лайни. */
  onHandoff: (prefill?: HandoffPrefill) => void
  /** Ссылка WhatsApp с ценой от Лайни: кнопка под последним ответом с ценой. */
  whatsapp: string | null
}

/** Ссылки на курсы и разделы сайта, которые Лайни назвала в ответе. */
function Cards({ cards }: { cards: AssistantCard[] }) {
  return (
    <ul className={styles.cards}>
      {cards.map((card) => (
        <li key={card.href}>
          <Link href={card.href} className={styles.card}>
            <span className={styles.cardText}>
              <span className={styles.cardTitle}>{card.title}</span>
              {card.note && <span className={styles.cardMeta}>{card.note}</span>}
            </span>
            <ChevronRight size={16} strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** Ответ готовится дольше этого — Лайни садится за ноутбук (только пока ответ правда ещё ждём). */
const LONG_WAIT_MS = 8000

/** Ожидание ответа: Лайни думает, а если ответ задерживается — работает за ноутбуком. */
function Waiting() {
  const [long, setLong] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setLong(true), LONG_WAIT_MS)
    return () => clearTimeout(timer)
  }, [])
  return (
    <div className={styles.thinking} role="status">
      <Mascot pose={long ? 'laptop' : 'think'} size="avatar" stage={false} />
      <span className={styles.dots}>
        {long ? 'Ещё немного, собираю ответ' : 'Смотрю курсы и расписание'}
      </span>
    </div>
  )
}

/**
 * Лента разговора. Пусто — Лайни с ноутбуком (крупно), приветствие и быстрые действия. После
 * первого вопроса Лайни у приветствия уходит: в окне один Лайни (решение владельца 16.10.2026) —
 * пока ждём ответ, он думает (лапа у подбородка) внизу ленты, у ответа. Лайни слева и смотрит
 * вправо, на сообщения.
 * Новые сообщения объявляются скринридеру (role="log").
 */
export function AssistantMessages({ chat, grumpy, onHandoff, whatsapp }: Props) {
  const end = useRef<HTMLDivElement>(null)
  const count = chat.messages.length
  const sulky = grumpy && !count
  // Кнопка передачи — только у последнего ответа, где Лайни её подготовил: данные там самые свежие.
  const lastHandoff = chat.messages.findLastIndex((m) => m.handoff)
  // Приветствие и кнопки — про страницу, где открыт чат (страница курса или общая).
  const intro = pageGreeting(usePageContext())
  // «Прислать расчёт в WhatsApp» — под последним ответом Лайни с суммой: текст берёт её оттуда.
  const lastPriced = chat.messages.findLastIndex(
    (m) => m.role === 'assistant' && hasPrice(m.content),
  )
  // Кнопки быстрых ответов — только у последнего сообщения разговора, пока клиент не ответил.
  const quick = chat.messages[count - 1]?.role === 'assistant' ? count - 1 : -1

  // Новое сообщение или ожидание — лента прокручивается к концу.
  useEffect(() => {
    if (count || chat.waiting) end.current?.scrollIntoView({ block: 'end' })
  }, [count, chat.waiting])

  return (
    <div className={styles.feed} role="log" aria-live="polite" aria-relevant="additions">
      <div className={styles.intro}>
        <p className={styles.bot}>{sulky ? ASSISTANT_GREETING_GRUMPY : intro.greeting}</p>
        {!count && (
          <div className={styles.introRow}>
            <Mascot pose={sulky ? 'sly' : 'laptop'} size="sm" eager stage={false} />
            <div className={styles.actions}>
              {intro.actions.map((action) => (
                <Button
                  key={action.id}
                  variant="outline"
                  size="sm"
                  disabled={chat.waiting}
                  onClick={() => (action.text ? chat.send(action.text) : onHandoff())}
                >
                  {action.label}
                </Button>
              ))}
            </div>
          </div>
        )}
      </div>
      {chat.messages.map((message, index) => (
        <div
          // Сообщения только добавляются в конец: порядковый номер устойчив.
          // biome-ignore lint/suspicious/noArrayIndexKey: у сообщений нет своих ID, список не переставляется
          key={index}
          className={message.role === 'user' ? styles.userRow : styles.botRow}
        >
          <p className={message.role === 'user' ? styles.user : styles.bot}>{message.content}</p>
          {index === quick && message.replies && message.replies.length > 0 && (
            <div className={styles.actions}>
              {message.replies.map((reply) => (
                <Button
                  key={reply}
                  variant="outline"
                  size="sm"
                  disabled={chat.waiting}
                  onClick={() => chat.send(reply)}
                >
                  {reply}
                </Button>
              ))}
            </div>
          )}
          {message.cards && message.cards.length > 0 && <Cards cards={message.cards} />}
          {((message.handoff && index === lastHandoff) || (whatsapp && index === lastPriced)) && (
            <div className={styles.actions}>
              <AssistantReplyActions
                handoff={index === lastHandoff ? message.handoff : undefined}
                whatsapp={index === lastPriced ? whatsapp : null}
                onHandoff={onHandoff}
              />
            </div>
          )}
        </div>
      ))}
      {chat.waiting && <Waiting />}
      {chat.error && (
        <div className={styles.error} role="alert">
          <p>{chat.error}</p>
          <div className={styles.actions}>
            <Button variant="outline" size="sm" onClick={chat.retry}>
              Повторить
            </Button>
            <Button variant="text" size="sm" onClick={() => onHandoff()}>
              Передать менеджеру
            </Button>
          </div>
        </div>
      )}
      <div ref={end} />
    </div>
  )
}
