import type { Payload } from 'payload'
import { anthropicReply, ModelError } from '@/domain/anthropicChat.mjs'
import {
  ASSISTANT_LIMITS,
  ASSISTANT_TOOLS,
  type AssistantCard,
  type CenterContacts,
  type ChatPage,
  clampReply,
  cleanReply,
  countTurns,
  demoReply,
  type HandoffDraft,
  type HandoffState,
  handoffDetails,
  hasPrice,
  isQuickAction,
  knowledgeForAnswer,
  managerFormReply,
  mentionedCards,
  modelHistory,
  promptLinks,
  quickAction,
  type StoredMessage,
  sitePageCard,
  systemPrompt,
  wantsManager,
  workTime,
} from '@/domain/assistant.mjs'
import { type ChatLang, dialogLanguage, languageReminder } from '@/domain/chatLanguage.mjs'
import { normalizePhone } from '@/domain/phone.mjs'
import { splitQuickReplies } from '@/domain/quickReplies.mjs'
import { getContacts } from '../contacts'
import type { HandoffPrefill } from '../useAssistant'
import {
  type ConversationSnapshot,
  findConversation,
  type StoredConversation,
  saveConversation,
} from './conversation'
import { loadKnowledge } from './knowledge'
import { type AssistantMode, leadsReachManagers, modelSettings } from './provider'
import { catalogLines, createTools, findCards } from './tools'

/** Сколько ждём модель, прежде чем честно сказать, что ответа нет. */
const MODEL_TIMEOUT_MS = 30_000
const RETRY_PAUSE_MS = 1500

/** Временный сбой: перегрузка или ошибка сервиса модели, обрыв сети (не пустой ответ). */
function retryable(error: unknown) {
  if (error instanceof ModelError)
    return error.status !== null && [429, 500, 502, 503, 504, 529].includes(error.status)
  return error instanceof TypeError
}

export type AssistantAnswer =
  | {
      status: 'ok'
      reply: string
      cards: AssistantCard[]
      /** Кнопки быстрых ответов под уточняющим вопросом. */
      replies: string[]
      demo: boolean
      handoff?: HandoffPrefill
      /** Клиент попросил связи: окно чата само открывает форму «имя + телефон». */
      form?: true
    }
  | { status: 'limit' | 'busy' | 'failed'; error: string }

const FAILED =
  'Не получилось получить ответ. Попробуйте ещё раз через минуту или передайте вопрос менеджеру.'

/** Обращение модели к инструменту — для страницы проверки ответов в админке. */
export type ToolCall = { name: string; input: unknown; result: unknown }

type Answer = {
  reply: string
  cards: AssistantCard[]
  replies: string[]
  handoff: HandoffDraft | null
  /** Сразу открыть форму передачи менеджеру. */
  form?: boolean
}

/** Что модель знает о передаче менеджеру: по снимку разговора на сервере. */
export function handoffState(snapshot: ConversationSnapshot | null | undefined): HandoffState {
  if (snapshot?.requestNumber)
    return { state: 'sent', number: snapshot.requestNumber, delivered: leadsReachManagers() }
  return snapshot?.handoff ? { state: 'prepared' } : { state: 'none' }
}

/** Данные передачи для кнопки под ответом. */
export function handoffPrefill(draft: HandoffDraft): HandoffPrefill {
  return {
    name: draft.name ?? '',
    phone: draft.phone ?? '',
    details: handoffDetails(draft),
  }
}

/** Разделы сайта после карточек курсов, без повторов; под ответом не больше четырёх карточек
 * и одного раздела (как на cad.kz: «рандомно не кидать ссылки»). */
function withPages(cards: AssistantCard[], pages: AssistantCard[]) {
  const extra = pages.filter((page) => !cards.some((card) => card.href === page.href))
  return [...cards, ...extra.slice(0, 1)].slice(0, 4)
}

/** Контакты центра для правил — из «Контакты и подвал». */
async function centerContacts(): Promise<CenterContacts> {
  const contacts = await getContacts()
  return {
    address: contacts.address,
    phone: contacts.callPhone?.label ?? null,
    email: contacts.email,
    hours: contacts.hours,
    whatsapp: Boolean(contacts.whatsappHref),
  }
}

async function modelAnswer(
  payload: Payload,
  messages: StoredMessage[],
  handoff: HandoffState,
  lang: ChatLang,
  onTool?: (call: ToolCall) => void,
  page?: ChatPage,
): Promise<Answer> {
  const tools = createTools(payload)
  const [knowledge, catalog, contacts] = await Promise.all([
    loadKnowledge(payload),
    // Сбой каталога не должен ломать ответ: курсы Лайни всё равно найдёт инструментом.
    catalogLines().catch(() => []),
    centerContacts(),
  ])
  const { apiKey, model } = modelSettings()
  const runTool = async (name: string, input: unknown) => {
    const result = await tools.run(name, input)
    onTool?.({ name, input, result })
    return result
  }
  const selected = knowledgeForAnswer(knowledge, messages, page)
  onTool?.({
    name: 'knowledgeSelection',
    input: { query: selected.query },
    result: {
      general: selected.general.map(({ product, text }) => ({ product, text })),
      topical: selected.topical.map(({ product, text }) => ({ product, text })),
    },
  })
  const system = systemPrompt({
    lang,
    knowledge: selected.general,
    topical: selected.topical,
    catalog,
    contacts,
    page,
    handoff,
    time: workTime(new Date()),
  })
  const signal = AbortSignal.timeout(MODEL_TIMEOUT_MS)
  const ask = () =>
    anthropicReply({
      fetchImpl: fetch,
      apiKey,
      model,
      system,
      messages: modelHistory(messages),
      tools: ASSISTANT_TOOLS,
      runTool,
      reminder: languageReminder(lang),
      signal,
    })
  // Сервис модели перегружен или оборвал связь — один повтор в пределах того же срока.
  const { text } = await ask().catch(async (error: unknown) => {
    if (signal.aborted || !retryable(error)) throw error
    await new Promise((resolve) => setTimeout(resolve, RETRY_PAUSE_MS))
    return ask()
  })
  // Строка «Кнопки: …» — варианты ответа кнопками под вопросом, в тексте её нет.
  const quick = splitQuickReplies(text)
  // Ссылки — только l-p.kz и адреса из правил и базы знаний; остальное сайт показывает карточками.
  // Жёсткий предел длины: правило в промпте модель нарушала (опыт cad.kz, 03.11.2026).
  const allowedLinks = promptLinks(
    [system[0], ...selected.topical.map((entry) => entry.text)].join('\n'),
  )
  const reply = clampReply(cleanReply(quick.text, allowedLinks))
  // Карточки — только когда они помогают: Лайни ещё уточняет (вопрос без цены) и назвала
  // несколько курсов для сравнения — карточки ни к чему (как на cad.kz).
  const named = mentionedCards(reply, tools.found, { limit: 3 })
  const asking = /\?\s*$/.test(reply) && !hasPrice(reply)
  return {
    reply,
    // Передача менеджеру подготовлена — под ответом кнопка подтверждения, вариантов не нужно.
    replies: tools.handoff() ? [] : quick.replies,
    // Курсы, названные в ответе, затем разделы сайта, которые модель попросила показать.
    cards: withPages(asking && named.length > 1 ? [] : named, tools.pages),
    handoff: tools.handoff(),
  }
}

/**
 * Ответ на последний вопрос разговора без сохранения: модель или демо-режим, плюс форма
 * продления под ответом о продлении. Ошибку модели пробрасывает.
 */
export async function answerMessages(
  payload: Payload,
  mode: AssistantMode,
  messages: StoredMessage[],
  options: { onTool?: (call: ToolCall) => void; handoff?: HandoffState; page?: ChatPage } = {},
): Promise<Answer> {
  const message = messages[messages.length - 1]?.content ?? ''
  // Язык разговора — по сообщениям клиента, иначе русский (как у Кадди, решение 11.11.2026).
  const lang = dialogLanguage(messages, 'ru', isQuickAction)
  let answer: Answer
  if (wantsManager(message)) {
    // «Позвоните мне», «свяжите с менеджером» — сразу форма, без модели и трёх обменов.
    // Телефон из сообщения подставляется в форму, остальное менеджер увидит в переписке.
    const phone = normalizePhone(message.replace(/[^\d+]/g, ''))
    answer = {
      reply: managerFormReply(workTime(new Date()).state, lang),
      cards: [],
      replies: [],
      handoff: { reason: 'Связаться с менеджером', ...(phone ? { phone } : {}) },
      form: true,
    }
  } else if (mode === 'demo') {
    const action = quickAction(message)
    const found = action ? [] : await findCards(message)
    const { text, cards } = demoReply(found, {
      first: messages.length <= 1,
      quick: Boolean(action),
      quickText: action?.demo,
    })
    // «Обучить сотрудников» — под ответом форма заявки на группу.
    const corporate = action?.id === 'corporate' ? sitePageCard('corporate') : null
    answer = { reply: text, cards: corporate ? [corporate] : cards, replies: [], handoff: null }
  } else
    answer = await modelAnswer(
      payload,
      messages,
      options.handoff ?? { state: 'none' },
      lang,
      options.onTool,
      options.page,
    )
  return answer
}

type TurnExtra = { mode: AssistantMode; clientHash: string; handoff?: HandoffDraft | null }

/**
 * Сохраняет новые сообщения разговора. Если разговор успели изменить параллельно (клиент передал
 * его менеджеру) — дописываем к свежей версии. Новый вопрос клиента параллельно — false: на
 * прошлый вопрос ответ ещё готовится.
 */
async function saveTurn(
  payload: Payload,
  key: string,
  stored: StoredConversation | null,
  added: StoredMessage[],
  extra: TurnExtra,
) {
  const build = (base: StoredConversation | null): ConversationSnapshot => {
    const snapshot = base?.snapshot
    const handoff = extra.handoff ?? snapshot?.handoff
    return {
      version: 1,
      mode: extra.mode,
      messages: [...(snapshot?.messages ?? []), ...added],
      clientHash: snapshot?.clientHash || extra.clientHash,
      ...(snapshot?.requestNumber ? { requestNumber: snapshot.requestNumber } : {}),
      // Последние данные передачи менеджеру: форма подтверждения и лид берут их отсюда, а не из браузера.
      ...(handoff ? { handoff } : {}),
    }
  }
  if (await saveConversation(payload, key, stored, build(stored))) return true
  const before = stored?.snapshot.messages.length ?? 0
  for (let attempt = 0; attempt < 3; attempt++) {
    const latest = await findConversation(payload, key)
    if (!latest || latest.snapshot.messages.length < before) return false
    if (latest.snapshot.messages.slice(before).some((m) => m.role === 'user')) return false
    if (await saveConversation(payload, key, latest, build(latest))) return true
  }
  return false
}

/**
 * Вопрос клиента → ответ Лайни. Сообщение клиента сохраняется и тогда, когда модель не ответила:
 * менеджер увидит вопрос в лиде, если клиент передаст разговор.
 */
export async function askAssistant(
  payload: Payload,
  mode: AssistantMode,
  input: { conversationId: string; message: string; page?: ChatPage },
  clientHash: string,
): Promise<AssistantAnswer> {
  const stored = await findConversation(payload, input.conversationId)
  const previous = stored?.snapshot.messages ?? []
  if (countTurns(previous) >= ASSISTANT_LIMITS.turns)
    return {
      status: 'limit',
      error: 'Разговор получился длинным. Передайте его менеджеру — он продолжит с этого места.',
    }
  const question: StoredMessage = {
    role: 'user',
    content: input.message,
    at: new Date().toISOString(),
  }
  const busy = {
    status: 'busy',
    error: 'Ответ на прошлый вопрос ещё готовится. Подождите немного.',
  } as const

  let answer: Answer | null = null
  try {
    answer = await answerMessages(payload, mode, [...previous, question], {
      handoff: handoffState(stored?.snapshot),
      page: input.page,
    })
  } catch (error) {
    // В журнал — только вид ошибки и код ответа, без текста запроса и ключа.
    const status = error instanceof ModelError ? error.status : null
    console.error('Консультант не ответил', error instanceof Error ? error.name : 'Error', status)
  }

  const added: StoredMessage[] = [question]
  if (answer)
    added.push({
      role: 'assistant',
      content: answer.reply,
      at: new Date().toISOString(),
      ...(answer.cards.length ? { cards: answer.cards } : {}),
      ...(answer.replies.length ? { replies: answer.replies } : {}),
    })
  const saved = await saveTurn(payload, input.conversationId, stored, added, {
    mode,
    clientHash,
    handoff: answer?.handoff,
  })
  if (!saved) return busy
  if (!answer) return { status: 'failed', error: FAILED }
  return {
    status: 'ok',
    reply: answer.reply,
    cards: answer.cards,
    replies: answer.replies,
    demo: mode === 'demo',
    ...(answer.handoff ? { handoff: handoffPrefill(answer.handoff) } : {}),
    ...(answer.form ? { form: true as const } : {}),
  }
}
