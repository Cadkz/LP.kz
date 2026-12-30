import type { Faq, Step } from './coursePage'
import { cms } from './payload'

/**
 * Страница «Компаниям» (аудит 25.12.2026, № 35): тексты из админки «Компаниям», пустые поля — отсюда.
 * Только то, что центр уже подтвердил: группа от 5 человек, формат, счёт, сертификат, лицензия на время
 * обучения (28.12.2026 — на всех курсах, кроме теоретических). Кого учили — список центра 30.12.2026.
 */
const TITLE = 'Обучение сотрудников'
const LEAD =
  'Соберём отдельную группу от 5 человек: проектирование, расчёты, 3D, сметы и 1С. Онлайн, у нас или у вас в офисе.'
const LICENCE = {
  title: 'Покупать программы ради обучения не нужно',
  text: 'На всех курсах, кроме теоретических, лицензию на программу даём мы. Она действует только на время обучения.',
}
const BENEFITS: Step[] = [
  {
    title: 'Только ваши сотрудники',
    text: 'Отдельная группа от 5 человек. Занятия ведёт тренер-практик.',
  },
  {
    title: 'Ваши задачи',
    text: 'Программу соберём под задачи компании и уровень группы.',
  },
  {
    title: 'Удобное время',
    text: 'Даты и часы подстроим под рабочий график.',
  },
  {
    title: 'Место на выбор',
    text: 'Онлайн, у нас или у вас в офисе.',
  },
  {
    title: 'Помощь с установкой',
    text: 'Программу ставят по нашей инструкции, потом мы выдаём лицензию. Не получается — техспециалисты помогут бесплатно.',
  },
  {
    title: 'Документы',
    text: 'Счёт на организацию, договор и документы для госзакупок — по запросу. Каждому слушателю — сертификат.',
  },
]
const STEPS: Step[] = [
  {
    title: 'Вы оставляете заявку',
    text: 'Пишете, сколько человек и каким программам нужно обучить. Имена сотрудников пока не нужны.',
  },
  {
    title: 'Согласуем условия',
    text: 'Менеджер свяжется в рабочее время: обсудит программу, даты и формат, рассчитает стоимость.',
  },
  {
    title: 'Готовимся к старту',
    text: 'Выставим счёт на организацию, пришлём инструкцию по установке и дадим лицензии на время обучения.',
  },
  {
    title: 'Проводим занятия',
    text: 'Тренер ведёт группу и разбирает задачи, которые встречаются в настоящих проектах.',
  },
  {
    title: 'Выдаём сертификаты',
    text: 'Сертификат получает каждый, кто прошёл обучение: по программам Autodesk — международный сертификат Autodesk, по остальным — сертификат центра.',
  },
]
const FAQ: Faq[] = [
  {
    question: 'Нужно ли покупать лицензии, чтобы обучить сотрудников?',
    answer:
      'Нет. На всех курсах, кроме теоретических, лицензию на программу даём мы — только на время обучения. Чтобы работать в программе после курса, понадобится своя.',
  },
  {
    question: 'Нас меньше пяти. Можно учиться?',
    answer:
      'Да, запишите сотрудников в ближайшую группу из расписания. В корзине выберите организацию и число мест — счёт в PDF будет сразу, а имена впишете после оплаты.',
  },
  {
    question: 'У сотрудников разный уровень. Что делать?',
    answer:
      'Напишите об этом в заявке: менеджер подберёт программу под уровень группы. Курсы есть и с нуля, и для тех, кто уже работает в программе.',
  },
  {
    question: 'Можно ли учиться у нас в офисе?',
    answer:
      'Да, для группы от 5 человек. Напишите в заявке, где вы находитесь и сколько будет человек.',
  },
]

/** Кто у нас учился: список прислал центр (30.12.2026). Только текстом, без логотипов. */
const CLIENTS = [
  'АО «ССГПО», АО «Алюминий Казахстана», АО «ТНК «Казхром» (группа ERG)',
  'ТОО «Корпорация Казахмыс»',
  'Казахский агротехнический университет им. С. Сейфуллина',
  'Высший аграрно-технический колледж',
  'ТОО «ПроектЭнергоСтрой-НС»',
  'ТОО «СтройИнвестМПС»',
  'ТОО «АСТЕЛ-К»',
  'ТОО «ProPipe Service»',
  'ОАО «ШАХРОФАР»',
]

const nonEmpty = (value: string | null | undefined) => value?.trim() || null

const stepRows = (list: { title?: string | null; text?: string | null }[] | null | undefined) =>
  (list ?? []).flatMap((row): Step[] => {
    const title = nonEmpty(row.title)
    const text = nonEmpty(row.text)
    return title && text ? [{ title, text }] : []
  })

const orDefault = <T>(list: T[], fallback: T[]) => (list.length ? list : fallback)

const clientRows = (text: string | null | undefined) =>
  orDefault(
    (text ?? '')
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean),
    CLIENTS,
  )

/** Организации, чьи сотрудники у нас учились, — для главной и «О центре». */
export async function getClients() {
  const payload = await cms()
  const doc = await payload.findGlobal({
    slug: 'companies-page',
    depth: 0,
    select: { clients: true },
  })
  return clientRows(doc.clients)
}

export async function getCompaniesPage() {
  const payload = await cms()
  const doc = await payload.findGlobal({ slug: 'companies-page', depth: 0 })
  const faq = (doc.faq ?? []).flatMap((row): Faq[] => {
    const question = nonEmpty(row.question)
    const answer = nonEmpty(row.answer)
    return question && answer ? [{ question, answer }] : []
  })
  return {
    title: nonEmpty(doc.title) ?? TITLE,
    lead: nonEmpty(doc.lead) ?? LEAD,
    licence: {
      title: nonEmpty(doc.licenceTitle) ?? LICENCE.title,
      text: nonEmpty(doc.licenceText) ?? LICENCE.text,
    },
    benefits: orDefault(stepRows(doc.benefits), BENEFITS),
    steps: orDefault(stepRows(doc.steps), STEPS),
    faq: orDefault(faq, FAQ),
    clients: clientRows(doc.clients),
    seo: doc.seo,
  }
}

export type CompaniesPage = Awaited<ReturnType<typeof getCompaniesPage>>
