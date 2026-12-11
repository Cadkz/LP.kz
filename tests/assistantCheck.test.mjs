import assert from 'node:assert/strict'
import test from 'node:test'
import {
  CHECK_LIMIT,
  CHECK_QUESTIONS,
  checkReply,
  describeCall,
  parseHistory,
  parseQuestions,
  pricesIn,
  splitChain,
} from '../src/domain/assistantCheck.mjs'

test('вопросы из поля: по строке, без пустых и повторов, не больше лимита', () => {
  assert.deepEqual(parseQuestions(' Курс Revit \n\n  \nКурс Revit\nAutoCAD'), [
    'Курс Revit',
    'AutoCAD',
  ])
  assert.equal(
    parseQuestions(Array.from({ length: 60 }, (_, i) => `в${i}`).join('\n')).length,
    CHECK_LIMIT,
  )
  assert.ok(CHECK_QUESTIONS.length >= 20 && CHECK_QUESTIONS.length <= CHECK_LIMIT)
  assert.ok(CHECK_QUESTIONS.some((line) => splitChain(line).length > 1))
})

test('разговор в одной строке и прошлые шаги', () => {
  assert.deepEqual(splitChain('Civil 3D → Генплан -> Онлайн'), ['Civil 3D', 'Генплан', 'Онлайн'])
  assert.deepEqual(parseHistory([{ question: ' Revit ', reply: 'С нуля?' }]), [
    { question: 'Revit', reply: 'С нуля?' },
  ])
  assert.equal(parseHistory([{ question: 'Revit' }]), null)
})

test('цена в ответе должна быть из расписания', () => {
  assert.deepEqual(pricesIn('265 281 ₸, в месяц 22 107 тенге'), ['265281', '22107'])
  const trace = [
    {
      name: 'courseSchedule',
      input: { query: 'Revit' },
      result: { courses: [{ groups: [{ price: { price: '265 281 ₸' } }] }] },
    },
  ]
  assert.deepEqual(checkReply('Курс стоит 265 281 ₸ за слушателя.', trace), [])
  const flags = checkReply('Курс стоит 250 000 ₸.', trace)
  assert.match(flags.map((f) => f.text).join(' '), /Цена не из инструментов: 250\s000 ₸/)
})

test('флаги правил: род, обещания, «передано», данные карты, контакты, вопросы', () => {
  const texts = (reply) =>
    checkReply(reply, [])
      .map((f) => f.text)
      .join(' | ')
  assert.match(texts('Я нашла для вас курс Revit.'), /без рода/)
  assert.doesNotMatch(texts('Нашлось два курса по Revit.'), /без рода/)
  assert.match(texts('После курса вас точно возьмут на работу.'), /трудоустройство/)
  assert.match(texts('Ваш вопрос передан менеджеру.'), /после подтверждённой передачи/)
  assert.doesNotMatch(texts('Передам ваш вопрос менеджеру.'), /подтверждённой/)
  assert.match(texts('Продиктуйте номер карты для оплаты.'), /данные карты/)
  assert.doesNotMatch(
    texts('Центр не спрашивает номер карты в чате — оплата на странице банка.'),
    /данные карты/,
  )
  assert.match(texts('Как вас зовут?'), /имя или телефон/)
  assert.doesNotMatch(texts('Оставьте имя и телефон в форме ниже.'), /имя или телефон/)
  assert.match(texts('Онлайн или очно? С нуля или уже работаете?'), /Вопросов в ответе: 2/)
  assert.match(texts('Цена 265 281 ₸. Пришлю в WhatsApp.'), /WhatsApp после цены/)
})

test('обращение к инструменту словами', () => {
  assert.equal(
    describeCall({
      name: 'courseSchedule',
      input: { query: 'Revit' },
      result: {
        courses: [
          { title: 'Revit с нуля', groups: [{ period: '12–23 января', price: { price: '1 ₸' } }] },
        ],
      },
    }),
    'courseSchedule(Revit) → Revit с нуля — 12–23 января, 1 ₸',
  )
  assert.equal(
    describeCall({
      name: 'searchCourses',
      input: { query: 'Tekla' },
      result: { courses: [], note: 'нет' },
    }),
    'searchCourses(Tekla) → ничего не нашлось (нет)',
  )
  assert.equal(
    describeCall({
      name: 'showSitePage',
      input: { page: 'corporate' },
      result: { status: 'shown', title: 'Обучение сотрудников' },
    }),
    'showSitePage(corporate) → кнопка раздела «Обучение сотрудников»',
  )
})
