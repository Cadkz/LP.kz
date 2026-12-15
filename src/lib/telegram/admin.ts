import type { Payload } from 'payload'
import { botName, telegramConfigured } from './api'
import { findChat, linkChat, loadChat } from './chat'
import { flushTelegram, sendToChat } from './queue'

/** Кнопки страницы «Telegram» в админке. */
export type TelegramAdminReply = { ok: true; message: string } | { ok: false; error: string }

const NO_TOKEN = {
  ok: false,
  error: 'На Vercel нет переменной TELEGRAM_BOT_TOKEN. Добавьте её и сделайте Redeploy.',
} as const

/** Столько ждём сообщения в группе после нажатия «Найти группу». */
const WAIT_SEC = 40

const howToFind = (bot: string) =>
  `Бот @${bot} не видит ни одной группы. Проверьте, что в группу добавлен именно @${bot}: если там другой бот, в Vercel лежит токен не от него. Если бот тот — нажмите кнопку ещё раз и сразу напишите в группе /start@${bot}, сайт ждёт ${WAIT_SEC} секунд.`

/** Проверочное сообщение: заодно видно, что бот может писать в эту группу. */
export async function sendCheck(payload: Payload): Promise<TelegramAdminReply> {
  if (!telegramConfigured()) return NO_TOKEN
  const { chat } = await loadChat(payload)
  if (!chat) return { ok: false, error: 'Группа ещё не подключена. Нажмите «Найти группу».' }
  const reply = await sendToChat(chat, {
    text: '👋 <b>Проверка связи</b>\nСайт l-p.kz пишет в эту группу: оплаты, заказы, заявки, брошенные корзины и сводку в 8:00.',
    buttons: [],
  })
  if (!reply.ok) return { ok: false, error: reply.error }
  return { ok: true, message: `Сообщение отправлено в группу «${chat.title}».` }
}

export async function searchGroup(payload: Payload): Promise<TelegramAdminReply> {
  if (!telegramConfigured()) return NO_TOKEN
  const me = await botName()
  if (!me.ok) return { ok: false, error: me.error }
  const found = await findChat(payload, WAIT_SEC)
  switch (found.status) {
    case 'error':
      return { ok: false, error: found.error }
    case 'none':
      return { ok: false, error: howToFind(me.name) }
    case 'choose':
      return {
        ok: true,
        message: 'Бот состоит в нескольких группах. Выберите нужную кнопкой ниже.',
      }
    case 'linked':
      return sendCheck(payload)
  }
}

/** Выбор группы из найденных — только из списка, который нашёл сам сайт. */
export async function chooseGroup(payload: Payload, id: string): Promise<TelegramAdminReply> {
  const { candidates } = await loadChat(payload)
  const chat = candidates.find((group) => group.id === id)
  if (!chat) return { ok: false, error: 'Такой группы нет в списке. Нажмите «Найти группу».' }
  await linkChat(payload, chat)
  return sendCheck(payload)
}

export async function resend(payload: Payload): Promise<TelegramAdminReply> {
  if (!telegramConfigured()) return NO_TOKEN
  const sent = await flushTelegram(payload)
  return { ok: true, message: sent ? `Отправлено: ${sent}.` : 'Отправлять нечего или не вышло.' }
}
