// Снимок каталога https://lp-kz.vercel.app на 29.12.2026: названия, уровни, темы, программы и ближайшие
// группы. На нём проверяются поиск и подсказка «Похожий курс уже с датой» — правила подбираются по словам
// названий, и на двух-трёх выдуманных курсах ошибок не видно. С базой не сверяется: это образец.

/** Адреса программ и тем по номерам. */
export const SOFTWARE = {
  3: ['autodesk-revit', 'Revit'],
  4: ['autocad', 'AutoCAD'],
  6: ['civil-3d', 'Civil 3D'],
  1: ['nanocad', 'nanoCAD'],
  12: ['navisworks', 'Navisworks'],
  5: ['autodesk-3ds-max', '3ds Max'],
  7: ['lira-fem', 'LIRA-FEM'],
  8: ['scad', 'SCAD Office'],
  9: ['avs-kz', 'АВС-KZ'],
  11: ['solidworks', 'SolidWorks'],
  13: ['inventor', 'Inventor'],
  14: ['fusion-360', 'Fusion 360'],
  10: ['1s', '1С'],
}
export const TOPICS = {
  3: ['bim-tekhnologiya', 'BIM-технологии'],
  2: ['grafika-i-sistemy-proektirovaniya', 'Графика и системы проектирования'],
  7: ['raschet-konstrukciy', 'Расчёт конструкций'],
  8: ['izyskaniya-genplan-dorogi', 'Изыскания, генплан и дороги'],
  9: ['smety-pto', 'Сметы и ПТО'],
  6: ['mashinostroenie', 'Машиностроение'],
  1: ['1s-predpriyatie-8', '1С: Предприятие 8'],
}

/** Номер | адрес | название | уровень | тема | программы */
const ROWS = `
1|autodesk-revit-mep-elektrika-slabotochnye-seti|Autodesk Revit MEP: электрика и слаботочные сети|start|3|3
2|autocad-osnovy-raboty|Онлайн курс «AutoCAD. Основы работы»|start|2|4
3|civil-3d-genplan|Онлайн-курс «Civil 3D. Генплан»|working|8|6
4|tekla-structures-km-kzh|Онлайн курс «Tekla Structures по КМ и КЖ»|working|3|
5|raschet-pk-lira-fem-soglasno-evronormam-sp-rk-en-prodvinutyh|Онлайн курс «Расчет в ПК LIRA-FEM согласно Евронормам СП РК EN» для продвинутых пользователей|working|7|7
6|osnovy-proektirovaniya-zhelezobetonnyh-konstrukciy-sp-rk-en|Онлайн курс «Основы проектирования железобетонных конструкций по СП РК EN 1992-1-1:2004/2011 (Eurocode 2)»|working|7|7
7|osnovy-smetnogo-dela-ispolzovaniem-smetnoy-sistemy-avs|Основы сметного дела с использованием сметной системы АВС|start|9|9
8|autocad-rasshirennye-vozmozhnosti|Онлайн курс «AutoCAD. Расширенные возможности»|working|2|4
9|autodesk-revit-arhitektora|Онлайн курс «Autodesk Revit для архитектора»|start|3|3
10|autocad-3d-modelirovanie-vizualizaciya|Онлайн курс «AutoCAD. 3D - моделирование и визуализация»|working|2|4
11|polnyy-bim-menedzher|Полный онлайн курс «BIM-менеджер»|working|3|3
12|kompleksnyy-autocad-p-id-autocad-plant-3d|Комплексный курс «AutoCAD P&ID и AutoCAD Plant 3D»||2|4
13|1s-buhgalteriya|Онлайн курс «1С:Бухгалтерия»|start|1|10
14|praktika-sozdaniya-cifrovyh-modeley-zdaniy-sooruzheniy|Онлайн курс «Практика создания цифровых моделей зданий и сооружений в системе LIRA-CAD (САПФИР)»|working|7|7
15|praktikum-autodesk-revit-structure|Онлайн практикум «Autodesk Revit Structure»|working|3|3
16|autodesk-revit-mep-ov-vk-osnovy|Autodesk Revit MEP: ОВ и ВК. Основы|start|3|3
17|raschet-pk-lira-fem-soglasno-eurocodes-sp-rk-en-uroven|Онлайн курс «Расчет в ПК LIRA-FEM согласно Eurocodes СП РК EN. Уровень Essentials (Для начинающих)»|start|7|7
18|autodesk-civil-3d-proektirovanie-vneshnih-setey-uglublennyy|Онлайн курс «Autodesk Civil 3D. Проектирование внешних сетей» (углубленный)|working|8|6
19|effektivnoe-3d-proektirovanie-solidworks-ot-eskiza-do-sborki|Онлайн курс «Эффективное 3D-проектирование в SolidWorks: от эскиза до сборки и чертежей по ЕСКД»|start|6|11
20|autodesk-civil-3d-inzhenerno-geodezicheskie-geologicheskie|Онлайн курс «Autodesk Civil 3D. Инженерно-геодезические и геологические изыскания»|working|8|6
21|praktikum-autodesk-revit-ov-vk|Практикум «Autodesk Revit ОВ и ВК»|working|3|3
22|autodesk-revit-structure-2027|Autodesk Revit Structure 2027|start|3|3
23|proektirovanie-avtomobilnyh-dorog-autodesk-civil-3d|Онлайн курс «Проектирование автомобильных дорог в Autodesk Civil 3D»|working|8|6
24|praktikum-revit-arhitektora|Практикум «Revit для архитектора»|working|3|3
25|seminar-dynamo-proektirovschikov-avtomatizaciya-zadach|Онлайн семинар «Dynamo для проектировщиков: автоматизация задач в Autodesk Revit»|working|3|3
26|osnovy-proektirovaniya-stalnyh-konstrukciy-sp-rk-en-1993-1-1|Онлайн курс «Основы проектирования стальных конструкций по СП РК EN 1993-1-1:2005/2011 (Eurocode 3)»|working|7|7
27|elektrosnabzhenie-osveschenie-molniezaschita-slabotochnye|Онлайн курс «Электроснабжение, освещение, молниезащита и слаботочные сети»|working|3|3
28|autodesk-advance-steel-bazovyy|«Autodesk Advance Steel». Базовый курс|start|3|
29|podhody-k-parametrizacii-rabota-osnovnym-funkcionalom|Онлайн курс «Подходы к параметризации и работа с основным функционалом Geomagic Design X»|start|6|
30|vizualnoe-instrumentalnoe-obsledovanie-zdaniy-sooruzheniy|Онлайн курс «Визуальное и инструментальное обследование зданий и сооружений»|working|7|7
31|razrabotka-smet-ispolzovaniem-bim|Онлайн курс «Разработка смет с использованием BIM»|working|9|9
32|seminar-sozdanie-sistemy-ventilyacii|Онлайн семинар «Создание системы вентиляции»|working|3|3
33|praktikum-autodesk-revit-arhitektura|Онлайн практикум «Autodesk Revit архитектура»|working|3|3
34|seminar-vozmozhnosti-vlozhennyh-semeystv-revit-dekompoziciya|Онлайн семинар «Возможности вложенных семейств в Revit. Декомпозиция и подсчёт»|working|3|3
35|scad-office|Онлайн курс «SCAD Office»|start|7|8
36|1s-predpriyatie-8-upravlenie-torgovley-kazahstana|1С: Предприятие 8. Управление торговлей для Казахстана. Практическое применение типовой конфигурации|start|1|10
37|1s-predpriyatie-8-buhgalteriya-kazahstana-prakticheskoe|1С: Предприятие 8. Бухгалтерия для Казахстана. Практическое применение типовой конфигурации (Редакция 3.0)|start|1|10
38|raschet-konstrukciy-zdaniy-sisteme-evrokodov-en-1992-1993|Расчет конструкций зданий по системе еврокодов EN 1992-1993 с применением комплекса Autodesk Robot Structural Analysis Professional|working|7|
39|bim-menedzhment-nachalnyy-uroven|Курс BIM-менеджмент. Начальный уровень|start|3|3
40|platforma-nanocad|Платформа nanoCAD|start|2|1
41|revit-arhitektora-revit-architecture|Курс «Revit для архитектора (Revit Architecture)»|start|3|3
42|unreal-engine-5-vizualizaciya-interera|Курс Unreal Engine 5 визуализация интерьера||2|5
43|civil-3d-proektirovanie-avtomobilnyh-dorog|Курс Civil 3D. Проектирование автомобильных дорог|working|8|6
44|autodesk-revit-mep-slabotochnye-seti|Autodesk Revit MEP: слаботочные сети|start|3|3
45|autodesk-revit-structure|Autodesk Revit Structure|start|3|3
46|autodesk-civil-3d|Autodesk Civil 3D|start|8|6
47|proektirovanie-nanocad-bim-elektro|Курс Проектирование в nanoCAD BIM Электро|start|3|1
48|proektirovanie-inzhenernyh-setey-civil-3d-iteris-seti|Проектирование инженерных сетей в Civil 3D (+ Итерис-сети)|working|8|6
49|autodesk-navisworks|Курс «Autodesk Navisworks»|start|3|12
51|bim-menedzhment-uglublennyy|Курс BIM-менеджмент. Углубленный курс|working|3|3
52|civil-3d-geodeziya|Курс Civil 3D. Геодезия|working|8|6
53|archicad|Курс ArchiCAD+|start|3|
54|autodesk-civil-3d-zheleznye-dorogi|Онлайн курс Autodesk Civil 3D. Железные дороги|working|8|6
55|autodesk-civil-3d-zheleznye-dorogi-uglublennyy|Курс Autodesk Civil 3D Железные дороги. Углубленный курс|working|8|6
56|autodesk-subassembly-composer-zheleznye-dorogi-uglublennyy|Курс Autodesk Subassembly Composer Железные дороги. Углубленный курс|working|8|6
57|vizualizaciya-3ds-max-v-ray-ispolzovaniem-unreal-engine-5|Курс «Визуализация в 3ds Max + V-Ray с использованием Unreal Engine 5»||2|5
58|model-studio-cs-truboprovody|Онлайн курс «Model Studio CS Трубопроводы»||2|
59|civil-3d-inzhenernaya-geodeziya-geologiya|Курс Civil 3D Инженерная геодезия и геология|working|8|6
60|ochnyy-raschet-normam-sp-rk-en-pk-lira-fem-prodvinutyy|Очный курс «Расчет по нормам СП РК EN в ПК LIRA-FEM» продвинутый уровень|working|7|7
61|autodesk-revit-arhitekturnye-interery|Курс «Autodesk Revit Архитектурные интерьеры»||3|3
62|raschet-pk-lira-fem-soglasno-evronormam-sp-rk-en-nulya|Курс «Расчет в ПК LIRA-FEM согласно Евронормам СП РК EN» с нуля|start|7|7
63|autodesk-fusion-360|Онлайн курс «Autodesk Fusion 360»|start|6|14
64|3d-skanirovanie-artec-leo-obrabotka-dannyh-artec-studio-20|Курс «3D-сканирование с Artec Leo и обработка данных в Artec Studio 20» (для начинающих)|start|6|
65|autodesk-inventor-2|Онлайн курс Autodesk Inventor|start|6|13
66|ot-razrabotchika-zapisi-nanocad-geonics|Онлайн курс от разработчика в записи «nanoCAD GeoniCS»||8|1
67|ot-razrabotchika-zapisi-nanocad-bim-ops|Онлайн курс от разработчика в записи «nanoCAD BIM ОПС»|start|3|1
68|ot-razrabotchika-zapisi-platforma-nanocad-avtomatizaciya|Онлайн курс от разработчика в записи «Платформа nanoCAD. Автоматизация в проектировании»|working|2|1
69|ot-razrabotchika-zapisi-platforma-nanocad-modul-mehanika|Онлайн курс от разработчика в записи «Платформа nanoCAD. Модуль «Механика»»|working|2|1
70|ot-razrabotchika-zapisi-platforma-nanocad-bazovyy|Онлайн курс от разработчика в записи «Платформа nanoCAD. Базовый курс»|start|2|1
71|ot-razrabotchika-zapisi-nanocad-bim-konstrukcii|Онлайн курс от разработчика в записи «nanoCAD BIM Конструкции»|start|3|1
72|ot-razrabotchika-zapisi-nanocad-bim-sks-bazovyy|Онлайн курс от разработчика в записи «nanoCAD BIM СКС. Базовый курс»|start|3|1
73|ot-razrabotchika-zapisi-platforma-nanocad-osnovy-3d|Онлайн курс от разработчика в записи «Платформа nanoCAD. Основы 3D-моделирования»|start|2|1
74|ot-razrabotchika-zapisi-platforma-nanocad-modul-spds|Онлайн курс от разработчика в записи «Платформа nanoCAD. Модуль «СПДС»»|working|2|1
75|sovremennaya-obrabotka-inzhenerno-geodezicheskih-izyskaniy|Онлайн курс «Современная обработка инженерно-геодезических изысканий с применением GNSS RTK технологий и CAD/BIM-среды»|working|8|6
76|zapisi-razrabotka-razdela-eom-autodesk-revit|Онлайн курс в записи «Разработка раздела ЭОМ в Autodesk Revit»|working|3|3
77|seminar-sozdanie-sistemy-pozharotusheniya|Онлайн семинар «Создание системы пожаротушения»|working|3|3
78|intensiv-rabota-metallicheskimi-konstrukciyami-km-uzly|Онлайн интенсив «Работа с металлическими конструкциями. КМ узлы»|working|3|3
79|zapisi-otoplenie-zhilyh-zdaniy-revit|Онлайн курс в записи «Отопление жилых зданий в Revit»|working|3|3
80|autodesk-revit-kak-razrabatyvat-plaginy-c-pomoschyu-ii-esli|Онлайн курс «Autodesk Revit. Как разрабатывать плагины на C# с помощью ИИ, если вы не программист»|working|3|3
81|autodesk-revit-dizayn-interera|Онлайн курс «Autodesk Revit. Дизайн интерьера»||3|3
82|seminar-vse-o-sovmestnoy-rabote-revit|Онлайн семинар «Всё о совместной работе в Revit»|working|3|3
83|zapisi-kondicionirovanie-zhilyh-zdaniy-revit|Онлайн курс в записи «Кондиционирование жилых зданий в Revit»|working|3|3
84|zapisi-ventilyaciya-zhilyh-zdaniy-revit|Онлайн курс в записи «Вентиляция жилых зданий в Revit»|working|3|3
85|autodesk-civil-3d-proektirovanie-generalnyh-planov|Онлайн курс «Autodesk Civil 3D. Проектирование генеральных планов»|working|8|6
86|autodesk-revit-konstruktiv|Онлайн курс «Autodesk Revit – конструктив»|start|3|3
87|bim-koordinator|Онлайн курс «BIM-координатор»|working|3|3
88|bim-manager|Курс «BIM-manager»|working|3|3
89|autodesk-navisworks-bystryy-start|Курс «Autodesk Navisworks. Быстрый старт»|start|3|12
90|osnovy-3ds-max|Онлайн курс «Основы 3ds Max»|start|2|5
91|autodesk-civil-3d-osnovy|Курс Autodesk Civil 3D. Основы|start|8|6
92|raschet-pk-lira-fem-soglasno-evronormam-sp-rk-en|Курс «Расчет в ПК LIRA-FEM согласно Евронормам СП РК EN» для начинающих пользователей|start|7|7
93|zhanadan-bastaushylarga-arnalgan-kr-ezh-en-standarttary|Жаңадан бастаушыларға арналған «ҚР ЕЖ EN стандарттары бойынша есептеу арқылы LIRA-CAD ПК пайдалануды үйрену» курсы|start|7|7
94|formirovanie-raschetnyh-shem-analiz-rezultatov-rascheta|Формирование расчетных схем и анализ результатов расчета зданий и сооружений в среде программного комплекса «SCAD Office v23» по СП РК EN для начинающих|start|7|8
95|ekspress-razrabotka-proektov-organizacii-stroitelstva|Онлайн экспресс-курс «Разработка проектов организации строительства с применением программного комплекса «АККОРД ПОС»|working|9|9
97|inzhener-pto-proektnaya-ispolnitelnaya-dokumentaciya-chtenie|Онлайн курс «Инженер ПТО: проектная и исполнительная документация, чтение сметной документации»|working|9|
98|raschet-ventilyacii-truboprovodov-magicad-revit-mep|Онлайн курс «Расчёт вентиляции и трубопроводов в MagiCAD для Revit MEP»|working|3|3
99|ekspress-inzhener-pto-stroitelstve-teplovyh-setey|Онлайн экспресс-курс «Инженер ПТО в строительстве тепловых сетей»|working|9|
100|mapinfo-professional-geoinformacionnaya-sistema|Онлайн курс «MapInfo Professional» (геоинформационная система)|start|8|
101|tektonicheskie-dvizheniya-deformacii-gornyh-porod|Онлайн курс «Тектонические движения и деформации горных пород»|working|8|
102|topomatik-robur-inzhenernye-seti|Онлайн курс «Топоматик Robur — Инженерные сети»||8|
103|geonics-plan-zemelnogo-uchastka|Онлайн курс «GeoniCS. План земельного участка»||8|1
104|revit-modelirovanie-inzhenernyh-razdelov-oblakam-tochek|Онлайн курс «Revit. Моделирование инженерных разделов по облакам точек»|working|3|3
105|autodesk-revit-kombinirovannyy|Autodesk Revit. Комбинированный курс||3|3
106|specialnyy-revit-proektirovanie-konstrukciy-lep|Специальный курс Revit проектирование конструкций ЛЭП|working|3|3
107|specialnyy-revit-metallicheskie-konstrukcii|Специальный курс «Revit. Металлические конструкции»|working|3|3
108|osnovy-revit-navisworks-gip-gap|Курс Основы Revit и Navisworks для ГИП и ГАП|start|3|3,12
110|revit-architecture-bazovyy-uroven|Курс «Revit Architecture. Базовый уровень»|start|3|3
111|vvodnyy-timso|Вводный курс в ТИМСО|start|3|
112|revit-modelirovanie-arhitekturnogo-konstruktivnogo-razdelov|Онлайн курс «Revit. Моделирование архитектурного и конструктивного разделов по облакам точек»|working|3|3
113|revit-modelirovanie-arhitekturnyh-konstruktivnyh-inzhenernyh|Онлайн курс Revit. Моделирование архитектурных, конструктивных и инженерных разделов по облакам точек|working|3|3
115|autodesk-revit-architecture-rasshirennyy|Autodesk Revit Architecture. Расширенный курс|working|3|3
116|autodesk-revit-architecture-2027|Онлайн курс «Autodesk Revit Architecture 2027»|start|3|3
117|autodesk-revit-mep-ov-vk-2027|Онлайн курс Autodesk Revit MEP: ОВ и ВК. 2027|start|3|3
`

/** Ближайшая группа, на которую можно записаться (sale) или встать в резерв. */
const SALE = {
  9: '2027-01-11',
  7: '2027-01-11',
  2: '2027-01-12',
  1: '2027-01-13',
  19: '2027-01-18',
  20: '2027-01-26',
  22: '2027-02-01',
  21: '2027-02-01',
  16: '2027-02-01',
  13: '2027-02-08',
  8: '2027-02-08',
  23: '2027-02-10',
  17: '2027-02-15',
  24: '2027-03-01',
  25: '2027-03-03',
  26: '2027-03-09',
  3: '2027-03-09',
  27: '2027-03-29',
  35: '2027-12-07',
}
const RESERVE = {
  11: '2027-03-31',
  18: '2027-04-05',
  4: '2027-04-13',
  28: '2027-04-19',
  10: '2027-05-11',
  30: '2027-05-17',
  29: '2027-05-17',
  31: '2027-06-14',
  5: '2027-06-21',
  14: '2027-07-19',
  32: '2027-08-17',
  33: '2027-08-30',
  12: '2027-09-15',
  6: '2027-09-15',
  34: '2027-11-09',
}

const numbers = (text) => (text ? text.split(',').map(Number) : [])

export const COURSES = ROWS.trim()
  .split('\n')
  .map((row) => {
    const [id, slug, title, level, topics, software] = row.split('|')
    const start = SALE[id] ?? RESERVE[id]
    return {
      id: Number(id),
      slug,
      title,
      level: level || null,
      topics: numbers(topics),
      software: numbers(software),
      next: start ? { start, state: SALE[id] ? 'sale' : 'reserve' } : null,
    }
  })
