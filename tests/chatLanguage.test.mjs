import assert from 'node:assert/strict'
import test from 'node:test'
import { anthropicReply } from '../src/domain/anthropicChat.mjs'
import { systemPrompt } from '../src/domain/assistant.mjs'
import {
  dialogLanguage,
  languageReminder,
  languageRule,
  messageLanguage,
} from '../src/domain/chatLanguage.mjs'

test('язык сообщения: казахский по буквам и частым словам', () => {
  assert.equal(messageLanguage('қазақша керек'), 'kk')
  assert.equal(messageLanguage('Аппараттық кілт'), 'kk')
  assert.equal(messageLanguage('бағасы қанша?'), 'kk')
  assert.equal(messageLanguage('AutoCAD керек'), 'kk')
  assert.equal(messageLanguage('Иә'), 'kk')
})

test('язык сообщения: русский, английский и непонятный', () => {
  assert.equal(messageLanguage('Сколько стоит AutoCAD LT?'), 'ru')
  assert.equal(messageLanguage('Да'), 'ru')
  assert.equal(messageLanguage('price for AutoCAD LT'), 'en')
  // Название программы, аббревиатура, число — язык не понятен.
  assert.equal(messageLanguage('АВС'), null)
  assert.equal(messageLanguage('AutoCAD Revit'), null)
  assert.equal(messageLanguage('2'), null)
  assert.equal(messageLanguage('ЛИРА-САПР'), null)
  // Замечание владельца 11.11: название программы строчными язык не меняет.
  assert.equal(messageLanguage('лира фем'), null)
  assert.equal(messageLanguage('скад офис'), null)
  assert.equal(messageLanguage('lira fem'), null)
  assert.equal(messageLanguage('Нужна смета'), 'ru')
  assert.equal(messageLanguage('ревит на год'), 'ru')
  assert.equal(messageLanguage('Revit for 3 years'), 'en')
})

test('разговор со скриншота владельца 11.11: после «қазақша керек» язык не возвращается на русский', () => {
  const talk = [
    { role: 'user', content: 'АВС' },
    { role: 'assistant', content: 'Для сметных расчётов подходит базовая АВС…' },
    { role: 'user', content: 'қазақша керек' },
    { role: 'assistant', content: 'Жақсы, енді қазақша жазамын…' },
    { role: 'user', content: 'Аппараттық кілт' },
  ]
  assert.equal(dialogLanguage(talk, 'ru'), 'kk')
  // Скриншот 16:39: «Құнын білгім келеді» → «лира фем» — разговор остаётся казахским.
  assert.equal(
    dialogLanguage(
      [
        { role: 'user', content: 'Құнын білгім келеді' },
        { role: 'assistant', content: 'Қай бағдарламаның бағасын білгіңіз келеді?' },
        { role: 'user', content: 'лира фем' },
      ],
      'ru',
    ),
    'kk',
  )
  // Следом короткое «1 лицензия» или название программы — язык остаётся казахским.
  assert.equal(dialogLanguage([...talk, { role: 'user', content: 'АВС, 2' }], 'ru'), 'kk')
})

test('язык разговора: казахская версия сайта, клиент пишет по-русски — русский; молчит — казахский', () => {
  assert.equal(dialogLanguage([{ role: 'user', content: 'АВС' }], 'kk'), 'kk')
  assert.equal(dialogLanguage([{ role: 'user', content: 'Нужна смета' }], 'kk'), 'ru')
  assert.equal(dialogLanguage([], 'en'), 'en')
})

test('кнопки быстрых действий язык не меняют', () => {
  const talk = [
    { role: 'user', content: 'бағасы қанша?' },
    { role: 'user', content: 'Подобрать программу' },
  ]
  assert.equal(
    dialogLanguage(talk, 'ru', (text) => text === 'Подобрать программу'),
    'kk',
  )
})

test('правило языка — в состоянии разговора, про русский прайс сказано', () => {
  const [, state] = systemPrompt({
    knowledge: [],
    contacts: { address: null, phone: null, email: null, hours: null, whatsapp: false },
    handoff: { state: 'none' },
    time: { state: 'work', text: '12:00' },
    page: { title: 'Главная', path: '/' },
    lang: 'kk',
  })
  assert.match(state, /Язык разговора — казахский/)
  assert.match(state, /результаты инструментов/)
  assert.match(languageRule('ru'), /только по-русски/)
  assert.doesNotMatch(languageRule('ru'), /не переходи на русский/)
})

test('пометка о языке — только внутри ответа инструмента', async () => {
  /** @type {any[]} */
  const calls = []
  const answers = [
    {
      stop_reason: 'tool_use',
      content: [{ type: 'tool_use', id: 't1', name: 'getPrice', input: {} }],
    },
    { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Бағасы 276 000 ₸.' }] },
  ]
  const fetchImpl = async (_url, init) => {
    calls.push(JSON.parse(String(init?.body)))
    return new Response(JSON.stringify(answers[calls.length - 1]))
  }
  const reminder = languageReminder('kk')
  const result = await anthropicReply({
    fetchImpl,
    apiKey: 'k',
    model: 'm',
    system: 'правила',
    messages: [{ role: 'user', content: 'Аппараттық кілт' }],
    tools: [],
    runTool: async () => ({ price: 276000 }),
    reminder,
  })
  assert.equal(result.text, 'Бағасы 276 000 ₸.')
  // Вопрос клиента — без пометки: отдельной репликой модель принимала её за слова клиента.
  const first = calls[0].messages.at(-1).content
  assert.equal(JSON.stringify(first).includes(reminder), false)
  const afterTool = calls[1].messages.at(-1).content
  assert.equal(afterTool.length, 1)
  assert.equal(afterTool[0].type, 'tool_result')
  assert.ok(afterTool[0].content.endsWith(reminder))
  assert.match(reminder, /о языке не упоминай/)
})

test('«Проверка Кадди»: ответ по-русски в казахском разговоре — флаг', async () => {
  const { checkReply } = await import('../src/domain/assistantCheck.mjs')
  const ru = 'Базовая АВС с привязкой к аппаратному ключу защиты — цена по запросу.'
  assert.ok(checkReply(ru, [], 'kk').some((flag) => /не на языке разговора/.test(flag.text)))
  const kk = 'Базалық АВС аппараттық кілтпен — бағасы сұрау бойынша.'
  assert.ok(!checkReply(kk, [], 'kk').some((flag) => /не на языке разговора/.test(flag.text)))
})

test('просьба о менеджере по-казахски и по-английски — сразу форма, ответ на языке клиента', async () => {
  const { wantsManager, managerFormReply } = await import('../src/domain/assistant.mjs')
  for (const text of [
    'Менеджермен байланыстырыңыз',
    'Маған хабарласыңыз',
    'Маған қоңырау шалыңыз, 87011234567',
    'Менеджер керек',
    'Маманмен сөйлескім келеді',
    'Call me please',
    'I want to talk to a manager',
    'Can someone contact me?',
  ])
    assert.equal(wantsManager(text), true, text)
  for (const text of [
    'Менеджер жауап бермейді, шағым жазғым келеді',
    'Ақшаны қайтару керек, менеджермен байланыстырыңыз',
    'AutoCAD бағасы қанша?',
    'Revit білетін адам керек, курс бар ма?',
    'I want a refund, call me',
    'How much is AutoCAD?',
  ])
    assert.equal(wantsManager(text), false, text)
  assert.match(managerFormReply('work', 'kk'), /формаға.*жұмыс уақытында хабарласады/)
  assert.match(managerFormReply('off', 'kk'), /ең жақын жұмыс уақытында/)
  assert.match(managerFormReply('work', 'en'), /in the form — a manager will contact you/)
  assert.match(managerFormReply('work'), /в форме — менеджер свяжется/)
})

test('смешанная речь — язык большинства слов; казахский русской раскладкой', () => {
  // Скриншот владельца 11.11, 16:42.
  assert.equal(messageLanguage('менде кылт бар авс уакыты отып кетты нестесем болад'), 'kk')
  assert.equal(messageLanguage('Здравствуйте, маған AutoCAD керек'), 'kk')
  assert.equal(messageLanguage('Сколько стоит, бағасы қанша'), 'kk')
  assert.equal(messageLanguage('Добрый день, сколько стоит Revit на год? Рахмет'), 'ru')
  assert.equal(messageLanguage('У меня ключ АВС, лицензия истекла, что делать?'), 'ru')
  assert.equal(messageLanguage('Hi, how much is AutoCAD? Рахмет'), 'en')
})

test('правило языка запрещает писать клиенту о выборе языка', () => {
  assert.match(languageRule('kk'), /О выборе языка клиенту не пиши/)
})
