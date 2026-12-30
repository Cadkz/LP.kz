// Разделы сайта для шапки, меню телефона и подвала. Адреса — новые; редиректы со старых
// адресов l-p.kz (/courses/, /schedule/, /about/ …) — на этапе 7.

/**
 * Главное меню: шапка (от 960 px) и меню на телефоне. Аудит навигации 14.12.2026: «Компаниям»
 * (обучение сотрудников — заказы на группы) и «Отзывы» (доверие) — в меню. «Новости» вернули
 * 30.12.2026 (владелец): без них в шапке раздел не найти.
 */
export const MAIN_NAV = [
  { title: 'Курсы', href: '/courses' },
  { title: 'Расписание', href: '/schedule' },
  { title: 'Тренеры', href: '/trainers' },
  { title: 'Компаниям', href: '/companies' },
  { title: 'Сертификация', href: '/certification' },
  { title: 'Отзывы', href: '/reviews' },
  { title: 'Новости', href: '/news' },
  { title: 'О центре', href: '/about' },
  { title: 'Контакты', href: '/contacts' },
]

/** Короткое меню в закреплённой строке шапки, когда полное уехало (аудит 25.12.2026, № 15). */
export const SHORT_NAV = MAIN_NAV.filter((item) =>
  ['/courses', '/schedule', '/companies'].includes(item.href),
)

/** Колонки ссылок в подвале. */
export const FOOTER_COLUMNS = [
  {
    title: 'Обучение',
    links: [
      { title: 'Каталог курсов', href: '/courses' },
      { title: 'Расписание', href: '/schedule' },
      { title: 'Тренеры', href: '/trainers' },
      { title: 'Сертификация Autodesk', href: '/certification' },
      { title: 'Обучение сотрудников', href: '/companies' },
    ],
  },
  {
    title: 'Учебный центр',
    links: [
      { title: 'О центре', href: '/about' },
      { title: 'Отзывы', href: '/reviews' },
      { title: 'Новости', href: '/news' },
      { title: 'Контакты', href: '/contacts' },
    ],
  },
  {
    title: 'Документы',
    links: [
      { title: 'Договор-оферта', href: '/about/oferta' },
      { title: 'Правила оплаты', href: '/about/payment' },
      { title: 'Правила возврата', href: '/about/refund' },
      { title: 'Политика конфиденциальности', href: '/about/privacy-policy' },
      { title: 'Реквизиты', href: '/about/requisites' },
    ],
  },
]

/**
 * Пункт меню активен на своей странице и на вложенных: /about/oferta → «О центре».
 * @param {string} href
 * @param {string} pathname
 */
export function isActiveHref(href, pathname) {
  const path = href.split('?')[0]
  return pathname === path || pathname.startsWith(`${path}/`)
}
