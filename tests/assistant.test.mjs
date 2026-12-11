import assert from 'node:assert/strict'
import test from 'node:test'
import {
  ASSISTANT_TOOLS,
  checkHandoff,
  clampReply,
  cleanReply,
  conversationText,
  handoffDetails,
  knowledgeForAnswer,
  mentionedCards,
  modelHistory,
  pageGreeting,
  promptLinks,
  sitePageCard,
  systemPrompt,
  validateChat,
  wantsManager,
  whatsappMessage,
  workTime,
} from '../src/domain/assistant.mjs'
import { normalizePhone } from '../src/domain/phone.mjs'

const ID = '0b9c8d1e-2f3a-4b5c-8d7e-6f5a4b3c2d1e'
const contacts = {
  address: 'г. Астана, пр. Абылай-хана, 27',
  phone: '+7 701 000-00-00',
  email: null,
  hours: 'Пн–Пт 9:00–18:00',
  whatsapp: true,
}

test('сообщение клиента: ключ разговора, длина, управляющие символы, страница', () => {
  assert.equal(validateChat({ conversationId: 'x', message: 'Привет' }).ok, false)
  assert.equal(validateChat({ conversationId: ID, message: '  ' }).ok, false)
  assert.equal(validateChat({ conversationId: ID, message: 'a'.repeat(1001) }).ok, false)
  const ok = validateChat({
    conversationId: ID.toUpperCase(),
    message: 'Курс Revit',
    page: { path: '/courses/revit', title: 'Revit с нуля' },
  })
  assert.ok(ok.ok)
  assert.equal(ok.value.conversationId, ID)
  assert.deepEqual(ok.value.page, { path: '/courses/revit', title: 'Revit с нуля' })
})

test('приветствие: на странице курса — про курс, иначе общее без «Связаться с менеджером»', () => {
  const course = pageGreeting({ path: '/courses/revit-s-nulya', title: 'Revit с нуля' })
  assert.match(course.greeting, /курс «Revit с нуля»/)
  assert.equal(course.actions.length, 3)
  const home = pageGreeting({ path: '/', title: 'Главная' })
  assert.match(home.greeting, /Лайни/)
  assert.ok(home.actions.every((a) => a.id !== 'manager'))
})

test('просьба о связи — сразу форма; жалоба и возврат — нет', () => {
  assert.equal(wantsManager('Свяжите меня с менеджером'), true)
  assert.equal(wantsManager('Перезвоните, пожалуйста'), true)
  assert.equal(wantsManager('Хочу вернуть деньги, свяжите с менеджером'), false)
  assert.equal(wantsManager('Сколько стоит курс Revit?'), false)
})

test('ответ к показу: без Markdown и чужих ссылок, cad.kz из правил можно', () => {
  const allowed = promptLinks('Лицензии продаёт CAD.kz — cad.kz')
  assert.equal(
    cleanReply('**Revit** с нуля. Подробнее на autodesk.com/revit. Лицензии — на cad.kz.', allowed),
    'Revit с нуля. Лицензии — на cad.kz.',
  )
  assert.equal(cleanReply('Карточка курса выше.'), 'Карточка курса ниже.')
})

test('длинный ответ обрезается целыми предложениями, вопрос в конце остаётся', () => {
  const text = 'Один. Два. Три. Четыре. Пять. Шесть. Онлайн или очно?'
  assert.equal(clampReply(text), 'Один. Два. Три. Четыре. Онлайн или очно?')
})

test('карточки — только названные курсы, по порядку, вложенное название не считается', () => {
  const found = [
    { id: 1, title: 'Revit с нуля', href: '/courses/a' },
    { id: 2, title: 'Revit с нуля. Продвинутый', href: '/courses/b' },
    { id: 3, title: 'AutoCAD для начинающих', href: '/courses/c' },
  ]
  const cards = mentionedCards(
    'Подойдёт «Revit с нуля. Продвинутый», потом AutoCAD для начинающих.',
    found,
  )
  assert.deepEqual(
    cards.map((c) => c.id),
    [2, 3],
  )
  assert.deepEqual(mentionedCards('Есть курсы по Revit.', found), [])
})

test('передача менеджеру: повод обязателен, телефон нормализуется, подписи для лида', () => {
  assert.equal(checkHandoff({}, normalizePhone).ok, false)
  const checked = checkHandoff(
    { reason: 'Группа для компании', people: '8', course: 'Revit', phone: '8 701 123 45 67' },
    normalizePhone,
  )
  assert.ok(checked.ok)
  assert.equal(checked.draft.phone, '+77011234567')
  assert.deepEqual(handoffDetails(checked.draft), [
    { title: 'Курс', value: 'Revit' },
    { title: 'Сколько человек', value: '8' },
    { title: 'Что нужно', value: 'Группа для компании' },
  ])
})

test('WhatsApp и переписка: курс со ссылкой, цена из ответа Лайни', () => {
  const messages = [
    { role: 'user', content: 'Сколько стоит Revit с нуля?' },
    {
      role: 'assistant',
      content: 'Курс стоит 265 281 ₸ за слушателя. В рассрочку — 22 107 ₸ в месяц.',
      cards: [{ id: 5, title: 'Revit с нуля', href: '/courses/revit' }],
    },
  ]
  const text = whatsappMessage(messages, undefined, 'https://lp-kz.vercel.app')
  assert.match(text, /после чата с Лайни/)
  assert.match(text, /— Revit с нуля: https:\/\/lp-kz\.vercel\.app\/courses\/revit/)
  assert.match(text, /265 281 ₸/)
  assert.match(conversationText(messages, { date: new Date(0) }), /^Переписка с Лайни/)
  assert.equal(modelHistory(messages).length, 2)
  assert.match(modelHistory(messages)[1].content, /\[Карточки под этим ответом: Revit с нуля\]/)
})

test('рабочее время по Астане: Пн–Пт 9–18', () => {
  assert.equal(workTime(new Date('2026-12-11T05:00:00Z')).state, 'work') // пятница 10:00
  assert.equal(workTime(new Date('2026-12-11T14:00:00Z')).state, 'off') // пятница 19:00
  assert.equal(workTime(new Date('2026-12-12T05:00:00Z')).state, 'off') // суббота
})

test('правила: Лайни, без продажи ПО и прайсов, контакты центра, разделы сайта', () => {
  const [stable, state] = systemPrompt({
    knowledge: [{ product: 'Все', text: 'Парковка у входа бесплатная.' }],
    catalog: ['Revit с нуля · Revit · С нуля'],
    contacts,
    handoff: { state: 'sent', number: 'LP-1', delivered: false },
    time: { state: 'work', text: 'пятница' },
  })
  assert.match(stable, /^Ты — Лайни/)
  assert.match(stable, /Адрес \(очные курсы\): г\. Астана/)
  assert.match(stable, /Revit с нуля · Revit/)
  assert.match(stable, /Парковка у входа/)
  assert.doesNotMatch(stable, /Кадди|sitePrices|searchPriceList|продлени/)
  assert.match(state, /Не пиши, что вопрос передан/)
  assert.deepEqual(
    ASSISTANT_TOOLS.map((tool) => tool.name),
    ['searchCourses', 'courseDetails', 'courseSchedule', 'handoffToManager', 'showSitePage'],
  )
  assert.equal(sitePageCard('corporate')?.href, '/request?kind=corporate')
  assert.equal(sitePageCard('nope'), null)
})

test('справка по теме: программа из вопроса, оплата по намерению', () => {
  const facts = [
    { product: 'Все', text: 'Общее правило.' },
    { product: 'Revit', text: 'На курсе Revit даём учебную версию.' },
    { product: 'AutoCAD', text: 'AutoCAD — учебная версия на 1 год.' },
    { product: 'Оплата', text: 'Рассрочка Kaspi одобряется банком.' },
  ]
  const revit = knowledgeForAnswer(facts, [
    { role: 'user', content: 'Нужна учебная версия ревит?' },
  ])
  assert.deepEqual(
    revit.general.map((f) => f.text),
    ['Общее правило.'],
  )
  assert.equal(revit.topical[0]?.product, 'Revit')
  const money = knowledgeForAnswer(facts, [{ role: 'user', content: 'Есть рассрочка каспи?' }])
  assert.ok(money.topical.some((f) => f.product === 'Оплата'))
})
