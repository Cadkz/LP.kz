import assert from 'node:assert/strict'
import test from 'node:test'
import { parseCsv, parseSchedule } from '../src/domain/courseSchedule.mjs'
import {
  addMonths,
  courseAction,
  dateToDay,
  dayToDate,
  formatOf,
  matchCourse,
  matchTrainer,
  monthlyPayment,
  planLaunchSync,
  saleState,
  sheetKeys,
} from '../src/domain/launchSync.mjs'

// Шапка и строки как в настоящей таблице «Расписание курсов» (выгрузка 03.12.2026): строки-месяцы,
// даты через «/» и «.», цена с ₸, повтор кода 2611-CVLG с опечаткой в годе, кавычки в названии.
const CSV = [
  ',,,,,,,,,,,,,,,',
  'Расписание учебных курсов на 3 месяца,,,,,,,,,,,,,,,',
  'Запланировано,,38,Ближайший старт,,13/01/2026,Максимум мест,,418,,,,,,,',
  '№,Наименование курса,Код запуска,Дата начала,Дата завершения,Дни проведения,Время,Место / формат,Преподаватель,Ответственный за курс,Мин. мест,Макс. мест,"Цена по прайсу, ₸","Стоимость за группу, ₸",Программа курса,Статус',
  ',Ноябрь 2026,,,,,,,,,,,,,,',
  '5,Онлайн курс «Autodesk Civil 3D. Проектирование генеральных планов»,2611-CVLG,09/11/2026,24/11/2026,12,19:00-21:30,онлайн ,Орлов Максим,Амангельдинова Махаббат,6,10,229 680 ₸,1 378 080 ₸,https://l-p.kz/courses/detail.php?ID=3404,Отменен',
  '8,Комплексный курс «AutoCAD P&ID и AutoCAD Plant 3D»,2611-AP,23.11.2026,08/12/2026,10,19:00-21:30,онлайн ,Орлов Максим,Ярлова Евгения,5,10,229 680 ₸,1 378 080 ₸,https://l-p.kz/courses/detail.php?ID=3270,Набор открыт',
  ',Декабрь 2026,,,,,,,,,,,,,,',
  '1,Онлайн курс «AutoCAD. Основы работы»,2612-ACAD,01/12/2026,14/12/2026,10,19:00-20:30,онлайн ,Габидулин Вилен ,Амангельдинова Махаббат,6,10,98 600 ₸,591 600 ₸,https://l-p.kz/courses/detail.php?ID=2934,Запущен',
  ',Январь 2027,,,,,,,,,,,,,,',
  '5,Онлайн курс «Autodesk Civil 3D. Проектирование генеральных планов»,2611-CVLG,13/01/2026,28/01/2026,12,19:00-22:00,онлайн ,Орлов Максим,Амангельдинова Махаббат,6,10,229 680 ₸,1 378 080 ₸,https://l-p.kz/courses/detail.php?ID=3404,Набор открыт',
  '3,Онлайн курс «AutoCAD. Основы работы»,2701-ACAD,12/01/2027,25/01/2027,10,19:00-20:30,онлайн ,Габидулин Вилен ,Ярлова Евгения,6,10,98 600 ₸,591 600 ₸,https://l-p.kz/courses/detail.php?ID=2934,Набор открыт',
  ',Июнь 2027,,,,,,,,,,,,,,',
  '3,Очный курс «1С:Бухгалтерия»,2706-1C,07/06/2027,11/06/2027,5,10:00-17:00,офлайн,Тулешова Бакытгуль,Амангельдинова Махаббат,5,10,87 000 ₸,435 000 ₸,https://l-p.kz/courses/detail.php?ID=3934,Набор открыт',
  '1,"Онлайн курс «Электроснабжение, освещение, молниезащита и слаботочные сети»",2704-CHRME,29/03/2027,09/04/2027,10,09:00-12:00,онлайн ,Чиликин Михаил,Амангельдинова Махаббат,6,10,229 680 ₸,1 378 080 ₸,,Набор открыт',
].join('\r\n')

const groups = parseSchedule(parseCsv(CSV)) ?? []

test('таблица: месяцы пропущены, даты, цена, места и формат разобраны', () => {
  assert.equal(groups.length, 7)
  const ap = groups[1]
  assert.equal(ap?.start, '2026-11-23')
  assert.equal(ap?.end, '2026-12-08')
  assert.equal(ap?.price, '229680')
  assert.equal(ap?.seatsMin, 5)
  assert.equal(ap?.seatsMax, 10)
  assert.equal(ap?.time, '19:00–21:30')
  assert.equal(groups[2]?.teacher, 'Габидулин Вилен')
  assert.equal(
    groups[6]?.title,
    'Онлайн курс «Электроснабжение, освещение, молниезащита и слаботочные сети»',
  )
})

test('повтор кода в таблице — ключ с датой, без кода — по названию и дате', () => {
  const keys = sheetKeys(groups)
  assert.equal(keys[0], '2611-CVLG/2026-11-09')
  assert.equal(keys[3], '2611-CVLG/2026-01-13')
  assert.equal(keys[1], '2611-AP')
  assert.deepEqual(sheetKeys([{ ...groups[1], code: '' }]), [
    'autocad-p&id-autocad-plant-3d/2026-11-23',
  ])
})

test('формат: онлайн, офлайн, адрес', () => {
  assert.equal(formatOf('онлайн '), 'online')
  assert.equal(formatOf('офлайн'), 'offline')
  assert.equal(formatOf('Очно, пр. Абылай-хана 27'), 'offline')
  assert.equal(formatOf('Zoom'), 'online')
  assert.equal(formatOf(''), 'online')
})

const courses = [
  { id: 1, title: 'Онлайн курс «AutoCAD. Основы работы»', aliases: [], lpId: '2934' },
  { id: 2, title: 'Civil 3D генплан', aliases: [], lpId: '3404' },
  { id: 3, title: '1С:Бухгалтерия', aliases: [], lpId: '3934' },
  {
    id: 4,
    title: 'Электроснабжение в Revit',
    aliases: ['Электроснабжение, освещение, молниезащита и слаботочные сети'],
    lpId: null,
  },
]
const trainers = [
  { id: 10, title: 'Габидулин Вилен Михайлович', sheetNames: [] },
  { id: 11, title: 'Орлов Максим', sheetNames: [] },
  { id: 12, title: 'Тулешова Бакытгуль', sheetNames: ['Тулешова Б.'] },
]

test('курс по номеру l-p.kz, по «Другому названию»; тренер по фамилии и имени', () => {
  assert.equal(matchCourse(groups[2], courses), 1)
  assert.equal(matchCourse(groups[6], courses), 4)
  assert.equal(matchCourse(groups[1], courses), null)
  assert.equal(matchTrainer('Габидулин Вилен ', trainers), 10)
  assert.equal(matchTrainer('Тулешова Б.', trainers), 12)
  assert.equal(matchTrainer('Вилен Габидулин', trainers), null)
  assert.equal(matchTrainer('', trainers), null)
})

test('план: новые, обновить, вручную — не трогать, пропавшие — скрыть, админские — мимо', () => {
  const launches = [
    {
      id: 100,
      code: '2612-ACAD',
      source: 'sheet',
      manualEdit: false,
      missing: false,
      sheetRow: null,
    },
    {
      id: 101,
      code: '2701-ACAD',
      source: 'sheet',
      manualEdit: true,
      missing: false,
      sheetRow: null,
    },
    {
      id: 102,
      code: '2510-OLD',
      source: 'sheet',
      manualEdit: false,
      missing: false,
      sheetRow: null,
    },
    { id: 103, code: '2611-AP', source: 'sheet', manualEdit: false, missing: true, sheetRow: null },
    { id: 104, code: 'CORP-1', source: 'admin', manualEdit: false, missing: false, sheetRow: null },
  ]
  const plan = planLaunchSync({ groups, launches, courses, trainers })
  assert.deepEqual(
    plan.create.map((row) => row.code),
    ['2611-CVLG/2026-11-09', '2611-CVLG/2026-01-13', '2706-1C', '2704-CHRME'],
  )
  assert.deepEqual(
    plan.update.map((row) => row.id),
    [103, 100],
  )
  assert.deepEqual(
    plan.manual.map((row) => row.id),
    [101],
  )
  assert.deepEqual(plan.missing, [102])
  assert.deepEqual(plan.back, [103])
  assert.deepEqual(plan.noCourse, ['Комплексный курс «AutoCAD P&ID и AutoCAD Plant 3D»'])
  const acad = plan.update.find((row) => row.id === 100)?.data
  assert.equal(acad?.course, 1)
  assert.equal(acad?.trainer, 10)
  assert.equal(acad?.price, 98600)
  assert.equal(acad?.start, '2026-12-01T12:00:00.000Z')
  assert.equal(acad?.status, 'started')
  assert.equal(plan.create.find((row) => row.code === '2706-1C')?.data.format, 'offline')
})

test('даты: день ↔ полдень UTC, по Астане тот же день', () => {
  assert.equal(dayToDate('2026-12-01'), '2026-12-01T12:00:00.000Z')
  assert.equal(dateToDay('2026-12-01T12:00:00.000Z'), '2026-12-01')
  // Полночь по Астане, выбранная в админке, — 19:00 UTC предыдущего дня.
  assert.equal(dateToDay('2026-11-30T19:00:00.000Z'), '2026-12-01')
  assert.equal(dateToDay(null), '')
  assert.equal(addMonths('2026-12-03', 3), '2027-03-03')
  assert.equal(addMonths('2026-11-30', 3), '2027-02-28')
})

test('статус запуска на сайте: продажа, резерв через 3 месяца, идёт, скрыт', () => {
  const today = '2026-12-03'
  const at = (start, end = start) => ({ start: dayToDate(start), end: dayToDate(end) })
  assert.equal(saleState({ ...at('2027-01-12'), status: 'open' }, today), 'sale')
  assert.equal(saleState({ ...at('2026-12-03'), status: 'open' }, today), 'sale')
  assert.equal(saleState({ ...at('2027-03-03'), status: 'open' }, today), 'sale')
  assert.equal(saleState({ ...at('2027-03-04'), status: 'open' }, today), 'reserve')
  assert.equal(saleState({ ...at('2027-06-07'), status: 'open', earlySale: true }, today), 'sale')
  assert.equal(saleState({ ...at('2026-12-01', '2026-12-14'), status: 'open' }, today), 'running')
  assert.equal(saleState({ ...at('2026-12-10'), status: 'started' }, today), 'running')
  assert.equal(saleState({ ...at('2026-11-01', '2026-11-20'), status: 'open' }, today), 'hidden')
  assert.equal(saleState({ ...at('2027-01-12'), status: 'cancelled' }, today), 'hidden')
  assert.equal(saleState({ ...at('2027-01-12'), status: 'open', missing: true }, today), 'hidden')
  assert.equal(saleState({ start: null, status: 'open' }, today), 'hidden')
})

test('кнопка курса и рассрочка', () => {
  assert.equal(courseAction(['running', 'sale', 'reserve']), 'sale')
  assert.equal(courseAction(['reserve', 'hidden']), 'reserve')
  assert.equal(courseAction([]), 'corporate')
  assert.equal(monthlyPayment(229680, 12), 19140)
  assert.equal(monthlyPayment(98600, 12), 8217)
  assert.equal(monthlyPayment(98600, 0), null)
  assert.equal(monthlyPayment(null, 12), null)
})
