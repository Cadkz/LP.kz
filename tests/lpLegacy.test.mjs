import assert from 'node:assert/strict'
import test from 'node:test'
import {
  absolute,
  catalogCourses,
  catalogMenu,
  infoPage,
  newsList,
  newsPage,
  teacherList,
  teacherPage,
} from '../src/domain/lpLegacy.mjs'

// Куски настоящих страниц l-p.kz (03.12.2026), сокращены.
const MENU = `<ul class="two_column clearfix"><li><h4>Темы</h4>
 <a href="/courses/index.php?th=37">1С: Предприятие 8</a>
 <a href="/courses/index.php?th=38">Графика и системы проектирования</a>
 </li><li><h4>Программные продукты</h4>
 <a href="/courses/index.php?pr=174">Autocad</a>
 <a href="/courses/index.php?pr=131">SCAD</a></li></ul>
 <nav><a href="/courses/index.php?pr=174" style="background-image: url(/x.png)">Autocad</a></nav>`

test('меню каталога: темы и программы по порядку, без повторов', () => {
  assert.deepEqual(catalogMenu(MENU), {
    topics: [
      { id: '37', title: '1С: Предприятие 8' },
      { id: '38', title: 'Графика и системы проектирования' },
    ],
    software: [
      { id: '174', title: 'Autocad' },
      { id: '131', title: 'SCAD' },
    ],
  })
})

const LIST = `<div class="block_list courses clearfix"><div class="courses_column">
 <div class="course_item" id="bx_651765591_2799">
 <h2><a href="/courses/detail.php?ID=2799">Autodesk Revit Structure 2027</a></h2>
 <div class="anounce_text">
 Курс представляет из себя последовательное создание BIM модели разделов КЖ и КМ </div>
 <p class="duration">Длительность: 40 ак.часов</p> </div>
 <div class="course_item" id="bx_651765591_2689">
 <h2><a href="/courses/detail.php?ID=2689">Курс BIM менеджмент. Начальный уровень</a></h2>
 <div class="anounce_text">
 <span style="color: #333333;">Базовый курс для специалистов. <br>
 </span><ul>
</ul> </div>
 <p class="duration">Длительность: 20 ак.часов</p> </div></div></div>`

test('курсы в списке темы: номер, название, анонс, длительность', () => {
  assert.deepEqual(catalogCourses(LIST), [
    {
      id: '2799',
      title: 'Autodesk Revit Structure 2027',
      summary: 'Курс представляет из себя последовательное создание BIM модели разделов КЖ и КМ',
      duration: '40 ак.часов',
    },
    {
      id: '2689',
      title: 'Курс BIM менеджмент. Начальный уровень',
      summary: 'Базовый курс для специалистов.',
      duration: '20 ак.часов',
    },
  ])
})

test('список тренеров: номер, имя, фото полным адресом', () => {
  const html = `<ul><li class="news-item" id="bx_3218110189_2937">
 <img src="/upload/iblock/d16/d16a.png" alt="" /> <p>Габидулин Вилен Михайлович</p>
 <a class="detail_link" href="/training/teachers/detail.php?ID=2937">подробнее</a>
 </li>
 <li class="news-item" id="bx_3218110189_2568">
 <img src="/upload/iblock/4b4/4b4e.png" alt="" /> <p>Дворниченко Александр</p>
 <a class="detail_link" href="/training/teachers/detail.php?ID=2568">подробнее</a>
 </li></ul>`
  assert.deepEqual(teacherList(html), [
    {
      id: '2937',
      name: 'Габидулин Вилен Михайлович',
      photo: 'https://l-p.kz/upload/iblock/d16/d16a.png',
    },
    {
      id: '2568',
      name: 'Дворниченко Александр',
      photo: 'https://l-p.kz/upload/iblock/4b4/4b4e.png',
    },
  ])
})

const TEACHER = `<div id="teacher_detail1" class="teacher_detail">
 <section class="detail_teacher_img">
 <img src="/upload/iblock/d16/d16a.png" alt="teacher_name">
 </section>
 <section class="detail_teacher_img_text">
 <h4>Габидулин Вилен Михайлович</h4>
 <h6>Инструктор курсов</h6>
 <ul>
 <li><a href="/courses/detail.php?ID=2934">Онлайн курс «AutoCAD. Основы работы» </a></li>
 <li><a href="/courses/detail.php?ID=2935">Онлайн курс «AutoCAD. Расширенные возможности»</a></li>
 </ul>
 <h6>Квалификация</h6>
 Сертифицированный инструктор курсов Autodesk AutoCAD<br>
<h2> </h2>
<h3>ОБРАЗОВАНИЕ</h3>
<ul>
 <li>Московский государственный университет им.М.В.Ломоносова (1986 г.);</li>
 <li><span style="color: #333333;">AUTOCAD</span><span style="color: #333333;"> 2012 CERTIFIED</span></li>
</ul>
<h3>ПРОФЕССИОНАЛЬНЫЙ ОПЫТ</h3>
<ul><li><b>СТАРШИЙ ПРЕПОДАВАТЕЛЬ</b> в Центре «Специалист» с 2007 г. по 2023;</li></ul>
 <img width="140" src="/image/8.png" height="210">
 </section>
 </div>`

test('страница тренера: должность, курсы, квалификация, резюме разметкой', () => {
  const page = teacherPage(TEACHER)
  assert.ok(page)
  assert.equal(page.name, 'Габидулин Вилен Михайлович')
  assert.equal(page.position, 'Инструктор курсов')
  assert.equal(page.photo, 'https://l-p.kz/upload/iblock/d16/d16a.png')
  assert.deepEqual(page.courses, ['2934', '2935'])
  assert.equal(page.qualification, 'Сертифицированный инструктор курсов Autodesk AutoCAD')
  assert.match(page.resume, /ОБРАЗОВАНИЕ/)
  assert.match(page.resume, /- Московский государственный университет/)
  assert.match(page.resume, /СТАРШИЙ ПРЕПОДАВАТЕЛЬ/)
  assert.doesNotMatch(page.resume, /AutoCAD. Основы работы/)
  assert.doesNotMatch(page.resume, /Инструктор курсов/)
  assert.ok(page.images.length >= 1)
  assert.equal(teacherPage('<div>нет</div>'), null)
})

test('список новостей: номер, дата, обложка; страниц списка', () => {
  const html = `<div class="news_list clearfix"><div class="news_column">
 <div class="news_item" id="bx_3218110189_3985">
 <div class="preview_info"><div class="preview_date">16.11.2026</div></div>
 <h3><a href="/about/news/3985/">SolidWorks: проектируйте детали</a></h3>
 <div class="anounce_text">
 <img width="377" src="/SolidWorks_ проектируйте детали.jpg" height="284"> </div>
 </div></div></div>
 <a href="/about/news/3985/favicon.ico?PAGEN_
		1=
		5">5</a>`
  const { news, pages } = newsList(html)
  assert.equal(pages, 5)
  assert.deepEqual(news, [
    {
      id: '3985',
      title: 'SolidWorks: проектируйте детали',
      publishedAt: '2026-11-16T07:00:00.000Z',
      cover:
        'https://l-p.kz/SolidWorks_%20%D0%BF%D1%80%D0%BE%D0%B5%D0%BA%D1%82%D0%B8%D1%80%D1%83%D0%B9%D1%82%D0%B5%20%D0%B4%D0%B5%D1%82%D0%B0%D0%BB%D0%B8.jpg',
    },
  ])
})

test('страница новости: текст, дата, анонс', () => {
  const html = `<h1 class="logo"> <a href="/">Учебный центр "Лайн-Практик"</a> </h1>
 <h1>Учебному центру «Лайн-Практик» - 20 лет!</h1>
 <p class="date"><span>13.10.2026</span></p>
 <div class="detail_text">
 <p><strong>13 октября 2026 года наш учебный центр отметил 20-летие.</strong> Два десятилетия мы развиваем образование.</p>
 <p>Спасибо!</p> </div><!--noindex-->`
  const page = newsPage(html)
  assert.ok(page)
  assert.equal(page.title, 'Учебному центру «Лайн-Практик» - 20 лет!')
  assert.equal(page.publishedAt, '2026-10-13T07:00:00.000Z')
  assert.match(page.body, /20-летие/)
  assert.match(page.body, /\n\nСпасибо!$/)
  assert.ok(page.excerpt.length > 10)
})

test('текстовая страница: без крошек, шапки раздела, стилей и h1', () => {
  const html = `<div id="content" class="main_content default_width">
 <div class="breadcrumb"><ul class="clearfix"><li><a href="/">Главная</a></li></ul></div>
 <section class="section_header clearfix"><div><h3>О центре</h3></div><nav><a href="/about/">Лайн-Практик</a></nav></section>
 <style>.pay { color: red }</style>
 <h1>Учебный центр "Лайн-Практик"</h1>
 <p>Обучение в нашем учебном центре повысит уровень качества Вашей работы.</p>
 <h2>Реквизиты компании:</h2> <b>БИН </b>061040001127<br>
 <!--noindex--><div>Поделиться</div>`
  const page = infoPage(html)
  assert.ok(page)
  assert.equal(page.title, 'Учебный центр "Лайн-Практик"')
  assert.doesNotMatch(page.body, /Главная|Лайн-Практик\]|color|Поделиться/)
  assert.match(page.body, /Обучение в нашем учебном центре/)
  assert.match(page.body, /061040001127/)
})

test('адрес картинки старого сайта полностью, с пробелами и кириллицей', () => {
  assert.equal(absolute('/upload/a.png'), 'https://l-p.kz/upload/a.png')
  assert.equal(absolute('https://l-p.kz/upload/b.png'), 'https://l-p.kz/upload/b.png')
  assert.equal(
    absolute('/Обложка 8.png'),
    'https://l-p.kz/%D0%9E%D0%B1%D0%BB%D0%BE%D0%B6%D0%BA%D0%B0%208.png',
  )
  assert.equal(absolute(''), '')
})
