/**
 * Меню и рабочий стол админки (18.12.2026): разделы названы по делу, а не по таблицам. Частое — сверху
 * и всегда на виду, редкое — в свёрнутых группах. Один список и для меню слева, и для рабочего стола.
 */
export type AdminLink = {
  href: string
  label: string
  /** Зачем сюда заходят — видно на рабочем столе. */
  note: string
  icon?: AdminIcon
  manager?: boolean
}
export type AdminIcon =
  | 'orders'
  | 'requests'
  | 'letters'
  | 'courses'
  | 'dates'
  | 'trainers'
  | 'reviews'
  | 'news'
  | 'home'
  | 'companies'
  | 'contacts'
export type AdminSection = { title: string; links: AdminLink[] }

const list = (slug: string) => `/admin/collections/${slug}`
const settings = (slug: string) => `/admin/globals/${slug}`

/** Каждый день: всегда раскрыто. */
export const ADMIN_MAIN: AdminSection[] = [
  {
    title: 'Продажи',
    links: [
      {
        href: list('orders'),
        label: 'Заказы',
        note: 'Оплата, резерв и заявки из корзины, счета',
        icon: 'orders',
        manager: true,
      },
      {
        href: list('course-requests'),
        label: 'Заявки',
        note: 'Вопросы, обучение сотрудников, сообщить о старте',
        icon: 'requests',
        manager: true,
      },
      {
        href: '/admin/letters',
        label: 'Письма о переменах',
        note: 'Перенос, отмена, перевод, возврат: кому ещё не сообщили',
        icon: 'letters',
        manager: true,
      },
    ],
  },
  {
    title: 'Курсы',
    links: [
      {
        href: list('courses'),
        label: 'Курсы',
        note: 'Название, программа, цена, обложка',
        icon: 'courses',
      },
      {
        href: list('launches'),
        label: 'Даты групп',
        note: 'Когда старт, места, тренер',
        icon: 'dates',
      },
      {
        href: list('trainers'),
        label: 'Тренеры',
        note: 'Фото, опыт, резюме',
        icon: 'trainers',
      },
      {
        href: list('reviews'),
        label: 'Отзывы',
        note: 'Добавить или скрыть отзыв',
        icon: 'reviews',
      },
    ],
  },
  {
    title: 'Сайт',
    links: [
      {
        href: list('publications'),
        label: 'Новости и акции',
        note: 'Написать и опубликовать новость',
        icon: 'news',
      },
      {
        href: settings('home-page'),
        label: 'Главная страница',
        note: 'Заголовок, цифры, тренеры, отзывы',
        icon: 'home',
      },
      {
        href: settings('companies-page'),
        label: 'Компаниям',
        note: 'Обучение сотрудников: условия, шаги, вопросы',
        icon: 'companies',
      },
      {
        href: settings('site-settings'),
        label: 'Контакты и подвал',
        note: 'Телефоны, адрес, часы, соцсети',
        icon: 'contacts',
      },
    ],
  },
]

/** Время от времени: свёрнутые группы. */
export const ADMIN_MORE: AdminSection[] = [
  {
    title: 'Оплата',
    links: [
      {
        href: list('order-payments'),
        label: 'Отметки об оплате',
        note: 'Деньги, которые отметил менеджер: Kaspi, счёт',
        manager: true,
      },
      {
        href: list('payments'),
        label: 'Оплаты картой',
        note: 'Попытки оплаты на сайте',
        manager: true,
      },
      { href: list('promo-codes'), label: 'Промокоды', note: 'Скидки по коду' },
      {
        href: settings('payment-settings'),
        label: 'Рассрочка и бронь',
        note: 'Наценка, срок рассрочки, сумма брони',
      },
      {
        href: settings('invoice-settings'),
        label: 'Реквизиты для счёта',
        note: 'Что печатается в счёте на оплату',
      },
    ],
  },
  {
    title: 'Вернуть клиента',
    links: [
      {
        href: list('cart-drafts'),
        label: 'Брошенные корзины',
        note: 'Начали оформлять и ушли',
      },
      {
        href: list('course-subscriptions'),
        label: 'Ждут открытия записи',
        note: 'Попросили сообщить о новой дате',
      },
      {
        href: '/admin/course-interest',
        label: 'Интерес к курсам',
        note: 'Что смотрят и кладут в корзину',
      },
    ],
  },
  {
    title: 'Страницы и картинки',
    links: [
      { href: list('pages'), label: 'Страницы сайта', note: 'О центре, оферта, реквизиты' },
      { href: list('media'), label: 'Картинки и файлы', note: 'Всё, что загружено на сайт' },
      {
        href: settings('course-page'),
        label: 'Общие блоки курсов',
        note: 'Как проходит обучение, сертификат, вопросы',
      },
      { href: list('course-topics'), label: 'Направления', note: 'Группы курсов в каталоге' },
      { href: list('software'), label: 'Программы', note: 'Revit, AutoCAD, 1С…' },
    ],
  },
  {
    title: 'Личный кабинет',
    links: [
      { href: list('study-groups'), label: 'Группы и записи', note: 'Уроки, ссылки, сертификаты' },
      { href: list('group-members'), label: 'Ученики групп', note: 'Кто в какой группе' },
      { href: list('students'), label: 'Кто зарегистрировался', note: 'Учётные записи учеников' },
      {
        href: list('course-surveys'),
        label: 'Анкеты слушателей',
        note: 'Данные для сертификата, оценки, отзывы',
      },
      {
        href: settings('cabinet-settings'),
        label: 'Настройки кабинета',
        note: 'Включить кабинет, тексты',
      },
    ],
  },
  {
    title: 'Лайни',
    links: [
      { href: list('conversations'), label: 'Диалоги', note: 'О чём спрашивают консультанта' },
      { href: list('assistant-knowledge'), label: 'База знаний', note: 'Чему учим Лайни' },
      { href: '/admin/assistant-check', label: 'Проверка ответов', note: 'Спросить и сверить' },
    ],
  },
  {
    title: 'Настройки и связи',
    links: [
      {
        href: '/admin/schedule',
        label: 'Google-таблица расписания',
        note: 'Прочитать сейчас, что не совпало',
      },
      { href: '/admin/bitrix24', label: 'Битрикс24', note: 'Что передано, ошибки передачи' },
      { href: '/admin/telegram', label: 'Telegram', note: 'Бот уведомлений' },
      {
        href: settings('sales-settings'),
        label: 'Сводка и напоминания',
        note: 'Утренняя сводка, письма, аналитика',
      },
      { href: list('users'), label: 'Сотрудники', note: 'Кто входит в админку' },
      { href: list('redirects'), label: 'Перенаправления', note: 'Старый адрес ведёт на новый' },
      { href: '/admin/old-addresses', label: 'Старые адреса', note: 'Проверка адресов l-p.kz' },
      { href: '/admin/import', label: 'Перенос со старого сайта', note: 'Разовая загрузка' },
    ],
  },
]

/** Менеджеру — только его разделы (владелец, 15.12.2026). */
export function adminSections(sections: AdminSection[], role: string | undefined) {
  if (role !== 'manager') return sections
  return sections
    .map((section) => ({ ...section, links: section.links.filter((link) => link.manager) }))
    .filter((section) => section.links.length)
}
