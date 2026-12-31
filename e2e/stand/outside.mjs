// Подставной внешний мир стенда: почтовый сервер (письма складывает в память) и банк Halyk.
// Письма: GET /letters?to=почта. Банк: токен, статус платежа; POST /bank/pay — «покупатель оплатил».

import { createServer } from 'node:http'
import { createServer as createTcpServer } from 'node:net'
import { OUTSIDE_PORT, SMTP_PORT } from './settings.mjs'

/** @type {{ to: string[], raw: string }[]} */
const letters = []
/** @type {Map<string, { amount: number, status: string, payout?: number }>} */
const payments = new Map()

/** Простейший SMTP: EHLO, AUTH, MAIL, RCPT, DATA. */
createTcpServer((socket) => {
  let to = []
  let data = null
  let rest = ''
  const say = (line) => socket.write(`${line}\r\n`)
  say('220 stand')
  socket.on('error', () => undefined)
  socket.on('data', (chunk) => {
    rest += chunk.toString('utf8')
    for (let end = rest.indexOf('\r\n'); end >= 0; end = rest.indexOf('\r\n')) {
      const line = rest.slice(0, end)
      rest = rest.slice(end + 2)
      if (data !== null) {
        if (line === '.') {
          letters.push({ to, raw: data })
          to = []
          data = null
          say('250 принято')
        } else data += `${line.startsWith('..') ? line.slice(1) : line}\r\n`
        continue
      }
      const command = line.slice(0, 4).toUpperCase()
      if (command === 'EHLO') socket.write('250-stand\r\n250 AUTH PLAIN LOGIN\r\n')
      else if (command === 'AUTH') say('235 ok')
      else if (command === 'RCPT') {
        to.push((line.match(/<([^>]+)>/)?.[1] ?? '').toLowerCase())
        say('250 ok')
      } else if (command === 'DATA') {
        data = ''
        say('354 пишите')
      } else if (command === 'QUIT') {
        say('221 пока')
        socket.end()
      } else say('250 ok')
    }
  })
}).listen(SMTP_PORT, '127.0.0.1')

/** Тема и текст письма: nodemailer кодирует кириллицу base64 или quoted-printable. */
function readLetter({ to, raw }) {
  const words = (text) =>
    text
      .replace(/\r\n[ \t]+/g, ' ')
      .replace(/\?=\s+=\?/g, '?==?')
      .replace(/=\?utf-8\?([bq])\?([^?]*)\?=/gi, (_all, kind, body) =>
        kind.toLowerCase() === 'b'
          ? Buffer.from(body, 'base64').toString('utf8')
          : quoted(body.replace(/_/g, ' ')),
      )
  const quoted = (text) =>
    Buffer.from(
      text
        .replace(/=\r\n/g, '')
        .replace(/=([0-9A-F]{2})/gi, (_all, hex) => String.fromCharCode(Number.parseInt(hex, 16))),
      'latin1',
    ).toString('utf8')
  const subject = words(raw.match(/^Subject: ([\s\S]*?)\r\n(?![ \t])/im)?.[1] ?? '')
  const parts = raw.split(/\r\n--[^\r\n]+/).map((part) => {
    const cut = part.indexOf('\r\n\r\n')
    const head = part.slice(0, cut)
    const body = part.slice(cut + 4)
    if (!/text\/plain/i.test(head)) return ''
    if (/base64/i.test(head)) return Buffer.from(body, 'base64').toString('utf8')
    return /quoted-printable/i.test(head) ? quoted(body) : body
  })
  return { to, subject, text: parts.join('\n').trim(), files: raw.match(/filename/gi)?.length ?? 0 }
}

async function bodyOf(request) {
  const chunks = []
  for await (const chunk of request) chunks.push(chunk)
  return Buffer.concat(chunks).toString('utf8')
}

/** Суммы, на которые банк отказывает ещё до страницы оплаты. */
const refusals = new Map()

createServer(async (request, response) => {
  const url = new URL(request.url ?? '/', 'http://stand')
  const json = (body, status = 200) => {
    response.writeHead(status, {
      'content-type': 'application/json',
      'access-control-allow-origin': '*',
    })
    response.end(JSON.stringify(body))
  }
  if (url.pathname === '/health') return json({ ok: true })
  if (url.pathname === '/letters') {
    const to = url.searchParams.get('to')?.toLowerCase()
    return json(letters.filter((letter) => !to || letter.to.includes(to)).map(readLetter))
  }
  if (url.pathname === '/bank/oauth2/token') {
    const amount = (await bodyOf(request)).match(/name="amount"\r\n\r\n(\d+)/)?.[1]
    // Как настоящий банк 30 и 31.12.2026: платёж на эту сумму он не даёт начать — отказывает или сломан.
    const refusal = refusals.get(Number(amount))
    if (refusal) return json({ code: refusal, message: 'Нет необходимых данных' }, refusal)
    return json({ access_token: 'stand-token', token_type: 'Bearer', expires_in: 1200 })
  }
  if (url.pathname === '/bank/refuse') {
    const { amount, status } = JSON.parse(await bodyOf(request))
    refusals.set(amount, status ?? 401)
    return json({ ok: true })
  }
  // Покупатель заплатил на странице банка: запоминаем и, как настоящий банк, уведомляем сайт.
  if (url.pathname === '/bank/pay') {
    const { payment, amount, status } = JSON.parse(await bodyOf(request))
    payments.set(payment.invoiceId, {
      amount: amount ?? payment.amount,
      status: status ?? 'CHARGE',
    })
    return json({ ok: true })
  }
  // Центр вернул деньги в кабинете банка: всю сумму или часть. Сайт об этом узнает, только если спросит.
  if (url.pathname === '/bank/refund') {
    const { invoiceId, amount } = JSON.parse(await bodyOf(request))
    const paid = payments.get(invoiceId)
    if (!paid) return json({ error: 'нет платежа' }, 404)
    const payout = (paid.payout ?? 0) + amount
    payments.set(invoiceId, { ...paid, payout, status: 'REFUND' })
    return json({ ok: true })
  }
  const status = url.pathname.match(/^\/bank\/check-status\/payment\/transaction\/(\d+)$/)
  if (status) {
    const paid = payments.get(status[1])
    if (!paid) return json({ resultCode: '107' })
    return json({
      resultCode: '100',
      transaction: {
        id: `stand-${status[1]}`,
        statusName: paid.status,
        amount: paid.amount - (paid.payout ?? 0),
        payoutAmount: paid.payout ?? 0,
        orgAmount: paid.amount,
        currency: 'KZT',
        cardMask: '440043...0000',
        reference: '1',
        approvalCode: '1',
      },
    })
  }
  json({ error: 'нет такой страницы' }, 404)
}).listen(OUTSIDE_PORT, '127.0.0.1')
