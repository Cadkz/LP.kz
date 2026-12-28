import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  FREE_TOPIC_KEY,
  isSafeTarget,
  legacyAddress,
  legacyKeyOf,
  sitemapLocs,
  storedVariants,
  withUtm,
} from '../src/domain/legacyRoutes.mjs'

/** Старый адрес по полной ссылке, как в карте сайта l-p.kz. */
const of = (link) => {
  const url = new URL(link)
  return legacyAddress(url.pathname, url.search)
}

test('адреса из карты старого сайта — все старые и ведут на нужную общую страницу', () => {
  const cases = [
    ['https://l-p.kz/map.php', '/'],
    ['https://l-p.kz/partners.php', '/about'],
    ['https://l-p.kz/prays-list.php', '/courses'],
    ['https://l-p.kz/about/ask.php', '/contacts'],
    ['https://l-p.kz/about/contacts.php', '/contacts'],
    ['https://l-p.kz/about/essentials.php', '/about/requisites'],
    ['https://l-p.kz/about/lp.php', '/about'],
    ['https://l-p.kz/seminary/BIM_standart%20_seminar.php', '/courses'],
    ['https://l-p.kz/seminary/index%281%29.php', '/courses'],
    ['https://l-p.kz/seminary/', '/courses'],
    ['https://l-p.kz/webinar/', '/courses'],
    ['https://l-p.kz/about/news/750/', '/news'],
    ['https://l-p.kz/MMKZ_ABOUT/index.php?ID=17', '/about'],
    ['https://l-p.kz/about/manufacturer/228/', '/about'],
    ['https://l-p.kz/about/job/2139/', '/about'],
    ['https://l-p.kz/courses/index.php?th=141', '/courses'],
    ['https://l-p.kz/courses/detail.php?ID=480', '/courses'],
    ['https://l-p.kz/training/teachers/detail.php?ID=295', '/trainers'],
    ['https://l-p.kz/MMKZ_EDUCATION/index.php?ID=23', '/courses'],
    ['https://l-p.kz/training/reviews/317/', '/reviews'],
    ['https://l-p.kz/oferta.php', '/about/oferta'],
    ['https://l-p.kz/privacy-policy.php', '/about/privacy-policy'],
    ['https://l-p.kz/payment.php', '/about/payment'],
    ['https://l-p.kz/refund.php', '/about/refund'],
    ['https://l-p.kz/courses/order.php?CID=480', '/courses'],
    ['https://l-p.kz/training/teachers/', '/trainers'],
    ['https://l-p.kz/about/news/', '/news'],
    ['https://l-p.kz/schedule/index.php', '/schedule'],
    ['https://l-p.kz/sitemap_iblock_20.xml', '/sitemap.xml'],
    ['https://l-p.kz/bitrix/admin/', '/'],
    ['https://l-p.kz/index.php', '/'],
  ]
  for (const [link, fallback] of cases) assert.equal(of(link)?.fallback, fallback, link)
})

test('страницы нового сайта — не старые адреса', () => {
  for (const path of [
    '/',
    '/courses',
    '/courses/',
    '/courses/revit-bazovyy',
    '/schedule',
    '/schedule/',
    '/about',
    '/about/',
    '/about/oferta',
    '/about/requisites',
    '/trainers/ivanov',
    '/news/novost',
    '/contacts',
    '/search',
    '/search/',
    '/upload/iblock/photo.jpg',
  ])
    assert.equal(legacyAddress(path), null, path)
  // Новый фильтр каталога — не старый адрес.
  assert.equal(legacyAddress('/courses', '?topic=bim'), null)
  // Поиск нового сайта открывается, старая страница поиска Битрикса ведёт на него.
  assert.equal(legacyAddress('/search', '?q=revit'), null)
  assert.equal(legacyAddress('/search/index.php', '?q=revit')?.fallback, '/search')
})

test('курс, тренер, новость, тема — ищутся по «Прежнему адресу»', () => {
  const course = of('https://l-p.kz/courses/detail.php?ID=480&utm_source=x')
  assert.equal(course?.key, '/courses/detail.php?ID=480')
  assert.ok(course?.records.includes('https://l-p.kz/courses/detail.php?ID=480'))
  // Параметр в другом регистре — тот же курс.
  assert.equal(legacyAddress('/Courses/Detail.php', '?id=480')?.key, course?.key)
  // Заявка на курс ведёт на сам курс.
  const order = of('https://l-p.kz/courses/order.php?CID=480')
  assert.equal(order?.key, '/courses/order.php?CID=480')
  assert.deepEqual(order?.records, course?.records)
  const trainer = of('https://l-p.kz/training/teachers/detail.php?ID=1564')
  assert.ok(trainer?.records.includes('https://l-p.kz/training/teachers/detail.php?ID=1564'))
  const news = of('https://l-p.kz/about/news/753')
  assert.equal(news?.key, '/about/news/753/')
  assert.ok(news?.records.includes('https://l-p.kz/about/news/753/'))
  assert.ok(news?.records.includes('/about/news/753'))
  const both = legacyAddress('/courses/', '?th=38&pr=174')
  assert.equal(both?.key, '/courses/index.php?th=38&pr=174')
  assert.ok(both?.records.includes('https://l-p.kz/courses/index.php?th=38'))
  assert.ok(both?.records.includes('https://l-p.kz/courses/index.php?pr=174'))
  assert.deepEqual(of('https://l-p.kz/webinar/')?.topicKeys, [FREE_TOPIC_KEY])
  // Номер не числом — без поиска записи, просто общая страница.
  assert.deepEqual(legacyAddress('/courses/detail.php', '?ID=abc')?.records, [])
})

test('варианты записи прежнего адреса', () => {
  const variants = storedVariants('/about/news/7/')
  assert.ok(variants.includes('https://l-p.kz/about/news/7/'))
  assert.ok(variants.includes('https://l-p.kz/about/news/7'))
  assert.ok(variants.includes('http://www.l-p.kz/about/news/7/'))
  assert.ok(storedVariants('/oferta.php').every((v) => v.endsWith('/oferta.php')))
})

test('старый адрес из админки — тот же ключ, что у запроса', () => {
  assert.equal(
    legacyKeyOf('https://l-p.kz/courses/detail.php?ID=480'),
    '/courses/detail.php?ID=480',
  )
  assert.equal(legacyKeyOf('l-p.kz/about/news/750'), '/about/news/750/')
  assert.equal(legacyKeyOf('/About/Lp.php'), '/about/lp.php')
  assert.equal(legacyKeyOf('/old/Page/'), '/old/page')
  assert.equal(legacyKeyOf(''), '')
})

test('метки utm переносятся, остальное — нет', () => {
  assert.equal(
    withUtm('/courses', '?ID=1&utm_source=ig&utm_campaign=a'),
    '/courses?utm_source=ig&utm_campaign=a',
  )
  assert.equal(withUtm('/courses?topic=bim', '?utm_source=ig'), '/courses?topic=bim&utm_source=ig')
  assert.equal(withUtm('/news', '?ID=1'), '/news')
})

test('куда можно вести перенаправление из админки', () => {
  assert.ok(isSafeTarget('/courses/revit'))
  assert.ok(isSafeTarget('https://l-p.kz/news'))
  assert.ok(!isSafeTarget('//evil.example'))
  assert.ok(!isSafeTarget('/\\evil.example'))
  assert.ok(!isSafeTarget('javascript:alert(1)'))
  assert.ok(!isSafeTarget('http://l-p.kz'))
  assert.ok(!isSafeTarget('courses'))
})

test('адреса из карты сайта', () => {
  const xml =
    '<?xml version="1.0"?><urlset><url><loc>https://l-p.kz/</loc></url>' +
    '<url><loc> https://l-p.kz/courses/index.php?th=37&amp;x=1 </loc></url></urlset>'
  assert.deepEqual(sitemapLocs(xml), [
    'https://l-p.kz/',
    'https://l-p.kz/courses/index.php?th=37&x=1',
  ])
})
