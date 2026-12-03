// Демоданные тестовой копии: контакты как на старом l-p.kz, страницы «О центре», «Договор-оферта»,
// «Реквизиты» и одна новость. Настоящий контент переносится со старого сайта на этапе 1.
// Запуск: pnpm seed:demo (или из pnpm demo:setup). С SEED_ONLY_IF_EMPTY=1 — только в пустую базу.

import config from '@payload-config'
import { getPayload } from 'payload'

const SETTINGS = {
  phones: [
    { label: '8 (7172) 57-11-00', tel: '+77172571100' },
    { label: '8 (701) 924-78-80', tel: '+77019247880' },
  ],
  whatsapp: '77019247880',
  socials: [
    { network: 'instagram', url: 'https://www.instagram.com/line_practic/' },
    { network: 'facebook', url: 'https://www.facebook.com/linepractic/' },
    { network: 'vk', url: 'https://vk.com/linepractic' },
  ],
  footerText:
    'Авторизованный учебный центр Autodesk в Астане с 2006 года. Курсы для проектировщиков, ' +
    'инженеров и бухгалтеров — в центре, онлайн и в корпоративных группах.',
}

const PAGES = [
  {
    slug: 'about',
    title: 'О центре',
    lead: 'Учебный центр «Лайн-Практик» работает в Астане с 2006 года.',
    // Текст — разметкой сайта (как на cad.kz): абзацы через пустую строку, «## » — раздел, «- » — список.
    body: [
      'Авторизованный учебный центр Autodesk, центр сертифицированного обучения «1С» ' +
        '(с 2007 года), авторизованный учебный центр Microsoft.',
      '## Чему учим',
      [
        '- Графика и системы проектирования: AutoCAD, Revit, 3ds Max, Civil 3D, nanoCAD',
        '- BIM и расчёт конструкций: ЛИРА-САПР, SCAD',
        '- Сметы: АВС-KZ',
        '- Машиностроение: SolidWorks',
        '- 1С:Предприятие 8',
      ].join('\n'),
      '## Как учим',
      'Занятия в учебном центре и онлайн в Zoom с тренером, выездные курсы на базе ' +
        'заказчика, корпоративное обучение и индивидуальные программы — без отрыва от работы.',
      'Демотекст тестовой копии. Полный текст — кнопкой «Перенести со старого сайта» в админке.',
    ].join('\n\n'),
  },
  {
    slug: 'oferta',
    title: 'Договор-оферта',
    lead: null,
    body: 'Текст договора — кнопкой «Перенести со старого сайта» в админке.',
  },
  {
    slug: 'requisites',
    title: 'Реквизиты',
    lead: null,
    body: 'Реквизиты — кнопкой «Перенести со старого сайта» в админке.',
  },
]

const NEWS = {
  title: 'Новый сайт учебного центра — тестовая версия',
  kind: 'news',
  excerpt: 'Собираем новый сайт: каталог курсов, расписание, запись и оплата онлайн.',
  body: [
    'Это демоновость тестовой копии нового сайта «Лайн-Практик».',
    'Дальше по плану: курсы и тренеры со старого сайта, расписание из Google-таблицы, ' +
      'запись на курс с передачей заявки в Битрикс24, оплата картой и ИИ-консультант.',
  ].join('\n\n'),
}

const payload = await getPayload({ config })
try {
  const onlyIfEmpty = process.env.SEED_ONLY_IF_EMPTY === '1'
  const { totalDocs } = await payload.count({ collection: 'pages', overrideAccess: true })
  if (onlyIfEmpty && totalDocs > 0) {
    console.log('Страницы уже есть — демоданные не загружаем.')
  } else {
    await payload.updateGlobal({ slug: 'site-settings', data: SETTINGS, overrideAccess: true })
    for (const page of PAGES) {
      const { docs } = await payload.find({
        collection: 'pages',
        where: { slug: { equals: page.slug } },
        limit: 1,
        overrideAccess: true,
      })
      const data = { ...page, status: 'published' }
      if (docs[0])
        await payload.update({ collection: 'pages', id: docs[0].id, data, overrideAccess: true })
      else await payload.create({ collection: 'pages', data, overrideAccess: true })
    }
    const news = await payload.count({ collection: 'publications', overrideAccess: true })
    if (news.totalDocs === 0)
      await payload.create({
        collection: 'publications',
        data: { ...NEWS, status: 'published' },
        overrideAccess: true,
      })
    console.log('Демоданные загружены: контакты, 3 страницы, новость.')
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
} finally {
  await payload.destroy()
  process.exit(process.exitCode ?? 0)
}
