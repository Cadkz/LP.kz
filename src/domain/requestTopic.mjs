// @ts-check
// Вопрос с известной темой: /request?kind=question&topic=exam. Заголовок говорит, о чём форма, в поле
// уже стоит вопрос — остаётся имя и телефон (аудит 25.12.2026, № 36).

/** @typedef {{ page: string, title: string, lead: string, hint: string, text: string }} RequestTopic */

/** @type {Record<string, RequestTopic>} */
const TOPICS = {
  exam: {
    page: '/certification',
    title: 'Цена экзамена Autodesk',
    lead: 'Оставьте телефон — менеджер сообщит цену экзамена ACP или ACE и как записаться.',
    hint: 'Допишите, по какой программе нужен экзамен: Revit, AutoCAD, Civil 3D, Fusion, Inventor',
    text: 'Сколько стоит экзамен Autodesk и как на него записаться?',
  },
  // Со страницы ваучера: цена там уже написана (аудит 28.12.2026, № 22).
  voucher: {
    page: '/certification',
    title: 'Ваучер на экзамен ACP',
    lead: 'Оставьте телефон — менеджер расскажет, как оплатить ваучер и записаться на экзамен.',
    hint: 'Допишите, по какой программе нужен экзамен: Revit, AutoCAD, Civil 3D',
    text: 'Хочу купить ваучер на экзамен Autodesk Certified Professional (ACP).',
  },
}

/** @param {string | undefined} key */
export const requestTopic = (key) =>
  (key && Object.hasOwn(TOPICS, key) ? TOPICS[key] : null) ?? null
