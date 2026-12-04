import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * Черновик «Уровня» курсов (просьба владельца 04.12.2026): по названию и назначению курса из
 * таблицы «Обложки курсов l-p.kz». С нуля — основы программы, базовые курсы, «для начинающих»;
 * для работающих — углублённые, продвинутые, практикумы, семинары, отраслевые и курсы по нормам.
 * Спорные (интерьеры, визуализация, узкие программы) не трогаем. Ставим только пустым — ручной
 * выбор в админке главнее. Курс ищем по адресу из таблицы (столбец «Адрес курса») или по
 * названию — на случай, если адрес на сайте поправили.
 */
const START: [string, string][] = [
  [
    'raschet-pk-lira-fem-soglasno-eurocodes-sp-rk-en-uroven',
    'Онлайн курс «Расчет в ПК LIRA-FEM согласно Eurocodes СП РК EN. Уровень Essentials (Для начинающих)»',
  ],
  ['autodesk-revit-structure-2027', 'Autodesk Revit Structure 2027'],
  ['autodesk-advance-steel-bazovyy', '«Autodesk Advance Steel». Базовый курс'],
  ['scad-office', 'Онлайн курс «SCAD office»'],
  [
    '1s-predpriyatie-8-buhgalteriya-kazahstana-prakticheskoe',
    '1С: Предприятие 8. Бухгалтерия для Казахстана. Практическое применение типовой конфигурации (Редакция 3.0)',
  ],
  ['vvodnyy-timso', 'Вводный курс в ТИМСО'],
  [
    '3d-skanirovanie-artec-leo-obrabotka-dannyh-artec-studio-20',
    'Курс «3D-сканирование с Artec Leo и обработка данных в Artec Studio 20» (для начинающих)',
  ],
  ['autodesk-navisworks-bystryy-start', 'Курс «Autodesk Navisworks. Быстрый старт»'],
  ['autodesk-navisworks', 'Курс «Autodesk Navisworks»'],
  ['revit-architecture-bazovyy-uroven', 'Курс «Revit Architecture. Базовый уровень»'],
  ['osnovy-revit-navisworks-gip-gap', 'Курс Основы Revit и Navisworks для ГИП и ГАП'],
  ['proektirovanie-nanocad-bim-elektro', 'Курс Проектирование в nanoCAD BIM Электро'],
  ['archicad', 'Курс ArchiCAD+'],
  ['autodesk-civil-3d-osnovy', 'Курс Autodesk Civil 3D. Основы'],
  ['autodesk-inventor', 'Курс Autodesk Inventor'],
  ['bim-menedzhment-nachalnyy-uroven', 'Курс BIM менеджмент. Начальный уровень'],
  ['autodesk-fusion-360', 'Онлайн курс «Autodesk Fusion 360»'],
  ['autodesk-revit-konstruktiv', 'Онлайн курс «Autodesk Revit – конструктив»'],
  ['autodesk-revit-architecture-2027', 'Онлайн курс «Autodesk Revit Architecture 2027»'],
  [
    'mapinfo-professional-geoinformacionnaya-sistema',
    'Онлайн курс «MapInfo Professional» (геоинформационная система)',
  ],
  [
    'ot-razrabotchika-zapisi-platforma-nanocad-bazovyy',
    'Онлайн курс от разработчика в записи "Платформа nanoCAD. Базовый курс"',
  ],
  [
    'ot-razrabotchika-zapisi-platforma-nanocad-osnovy-3d',
    'Онлайн курс от разработчика в записи "Платформа nanoCAD. Основы 3D-моделирования"',
  ],
  [
    'ot-razrabotchika-zapisi-nanocad-bim-konstrukcii',
    'Онлайн курс от разработчика в записи "NanoCAD BIM Конструкции"',
  ],
  [
    'ot-razrabotchika-zapisi-nanocad-bim-ops',
    'Онлайн курс от разработчика в записи "nanoCAD BIM ОПС"',
  ],
  [
    'ot-razrabotchika-zapisi-nanocad-bim-sks-bazovyy',
    'Онлайн курс от разработчика в записи "NanoCAD BIM СКС. Базовый курс"',
  ],
  ['autodesk-revit-mep-ov-vk-2027', 'Онлайн курс Autodesk Revit MEP: ОВ и ВК. 2027'],
  [
    'formirovanie-raschetnyh-shem-analiz-rezultatov-rascheta',
    'Формирование расчетных схем и анализ результатов расчета зданий и сооружений в среде программного комплекса «SCAD Office v23» по СП РК EN для начинающих',
  ],
  ['autodesk-civil-3d', 'Autodesk Civil 3D'],
  ['autodesk-revit-mep-slabotochnye-seti', 'Autodesk Revit MEP: слаботочные сети'],
  ['autodesk-revit-structure', 'Autodesk Revit Structure'],
  [
    'zhanadan-bastaushylarga-arnalgan-kr-ezh-en-standarttary',
    'Жаңадан бастаушыларға арналған «ҚР ЕЖ EN стандарттары бойынша есептеу арқылы LIRA-CAD ПК пайдалануды үйрену» курсы',
  ],
  [
    'raschet-pk-lira-fem-soglasno-evronormam-sp-rk-en',
    'Курс «Расчет в ПК LIRA-FEM согласно Евронормам СП РК EN» для начинающих пользователей',
  ],
  [
    'raschet-pk-lira-fem-soglasno-evronormam-sp-rk-en-nulya',
    'Курс «Расчет в ПК LIRA-FEM согласно Евронормам СП РК EN» с нуля',
  ],
  ['revit-arhitektora-revit-architecture', 'Курс «Revit для архитектора (Revit Architecture)»'],
  ['autodesk-inventor-2', 'Онлайн курс Autodesk Inventor'],
  ['platforma-nanocad', 'Платформа NanoCAD'],
  ['autodesk-revit-mep-ov-vk-osnovy', 'Autodesk Revit MEP: ОВ и ВК. Основы'],
  ['autodesk-revit-arhitektora', 'Онлайн курс «Autodesk Revit для архитектора»'],
  [
    'osnovy-smetnogo-dela-ispolzovaniem-smetnoy-sistemy-avs',
    'Основы сметного дела с использованием сметной системы АВС',
  ],
  ['autocad-osnovy-raboty', 'Онлайн курс «AutoCAD. Основы работы»'],
  [
    'autodesk-revit-mep-elektrika-slabotochnye-seti',
    'Autodesk Revit MEP: электрика и слаботочные сети',
  ],
  [
    'effektivnoe-3d-proektirovanie-solidworks-ot-eskiza-do-sborki',
    'Онлайн курс «Эффективное 3D-проектирование в SolidWorks: от эскиза до сборки и чертежей по ЕСКД»',
  ],
  ['1s-buhgalteriya', 'Онлайн курс «1С:Бухгалтерия»'],
  [
    'podhody-k-parametrizacii-rabota-osnovnym-funkcionalom',
    'Онлайн курс «Подходы к параметризации и работа с основным функционалом Geomagic Design X»',
  ],
  [
    '1s-predpriyatie-8-upravlenie-torgovley-kazahstana',
    '1С: Предприятие 8. Управление торговлей для Казахстана. Практическое применение типовой конфигурации',
  ],
  ['osnovy-3ds-max', 'Онлайн курс "Основы 3Ds MAX"'],
]

const WORKING: [string, string][] = [
  [
    'autodesk-civil-3d-proektirovanie-vneshnih-setey-uglublennyy',
    'Онлайн курс «Autodesk Civil 3D. Проектирование внешних сетей» (углубленный)',
  ],
  ['praktikum-autodesk-revit-ov-vk', 'Практикум «Autodesk Revit ОВ и ВК»'],
  ['autocad-rasshirennye-vozmozhnosti', 'Онлайн курс «AutoCAD. Расширенные возможности»'],
  ['praktikum-revit-arhitektora', 'Практикум «Revit для архитектора»'],
  ['civil-3d-genplan', 'Онлайн-курс «Civil 3D. Генплан»'],
  [
    'elektrosnabzhenie-osveschenie-molniezaschita-slabotochnye',
    'Онлайн курс «Электроснабжение, освещение, молниезащита и слаботочные сети»',
  ],
  ['polnyy-bim-menedzher', 'Полный онлайн курс «BIM-менеджер»'],
  ['tekla-structures-km-kzh', 'Онлайн курс «Tekla Structures по КМ и КЖ»'],
  [
    'autocad-3d-modelirovanie-vizualizaciya',
    'Онлайн курс «AutoCAD. 3D - моделирование и визуализация»',
  ],
  [
    'vizualnoe-instrumentalnoe-obsledovanie-zdaniy-sooruzheniy',
    'Онлайн курс «Визуальное и инструментальное обследование зданий и сооружений»',
  ],
  ['razrabotka-smet-ispolzovaniem-bim', 'Онлайн курс «Разработка смет с использованием BIM»'],
  [
    'raschet-pk-lira-fem-soglasno-evronormam-sp-rk-en-prodvinutyh',
    'Онлайн курс «Расчет в ПК LIRA-FEM согласно Евронормам СП РК EN» для продвинутых пользователей',
  ],
  [
    'praktika-sozdaniya-cifrovyh-modeley-zdaniy-sooruzheniy',
    'Онлайн курс «Практика создания цифровых моделей зданий и сооружений в системе LIRA-CAD (САПФИР)»',
  ],
  ['seminar-sozdanie-sistemy-ventilyacii', 'Онлайн семинар «Создание системы вентиляции»'],
  ['praktikum-autodesk-revit-arhitektura', 'Онлайн практикум «Autodesk Revit архитектура»'],
  [
    'seminar-vozmozhnosti-vlozhennyh-semeystv-revit-dekompoziciya',
    'Онлайн семинар «Возможности вложенных семейств в Revit. Декомпозиция и подсчёт»',
  ],
  [
    'autodesk-civil-3d-zheleznye-dorogi-uglublennyy',
    'Курс Autodesk Civil 3D Железные дороги. Углубленный курс',
  ],
  [
    'autodesk-subassembly-composer-zheleznye-dorogi-uglublennyy',
    'Курс Autodesk Subassembly Composer Железные дороги. Углубленный курс',
  ],
  ['bim-menedzhment-uglublennyy', 'Курс BIM менеджмент. Углубленный курс'],
  ['civil-3d-inzhenernaya-geodeziya-geologiya', 'Курс Civil 3D Инженерная геодезия и геология'],
  ['civil-3d-geodeziya', 'Курс Civil 3D. Геодезия'],
  [
    'civil-3d-proektirovanie-avtomobilnyh-dorog',
    'Курс Civil 3D. Проектирование автомобильных дорог',
  ],
  [
    'intensiv-rabota-metallicheskimi-konstrukciyami-km-uzly',
    'Онлайн интенсив «Работа с металлическими конструкциями. КМ узлы»',
  ],
  [
    'tektonicheskie-dvizheniya-deformacii-gornyh-porod',
    'Онлайн курс "Тектонические движения и деформации горных пород"',
  ],
  [
    'raschet-ventilyacii-truboprovodov-magicad-revit-mep',
    'Онлайн курс «Расчёт вентиляции и трубопроводов в MagiCAD для Revit MEP»',
  ],
  [
    'sovremennaya-obrabotka-inzhenerno-geodezicheskih-izyskaniy',
    'Онлайн курс «Современная обработка инженерно-геодезических изысканий с применением GNSS RTK технологий и CAD/BIM-среды»',
  ],
  [
    'autodesk-civil-3d-proektirovanie-generalnyh-planov',
    'Онлайн курс «Autodesk Civil 3D. Проектирование генеральных планов»',
  ],
  [
    'autodesk-revit-kak-razrabatyvat-plaginy-c-pomoschyu-ii-esli',
    'Онлайн курс «Autodesk Revit. Как разрабатывать плагины на C# с помощью ИИ, если вы не программист»',
  ],
  [
    'revit-modelirovanie-arhitekturnogo-konstruktivnogo-razdelov',
    'Онлайн курс «Revit. Моделирование архитектурного и конструктивного разделов по облакам точек»',
  ],
  [
    'revit-modelirovanie-inzhenernyh-razdelov-oblakam-tochek',
    'Онлайн курс «Revit. Моделирование инженерных разделов по облакам точек»',
  ],
  [
    'zapisi-ventilyaciya-zhilyh-zdaniy-revit',
    'Онлайн курс в записи «Вентиляция жилых зданий в Revit»',
  ],
  [
    'zapisi-kondicionirovanie-zhilyh-zdaniy-revit',
    'Онлайн курс в записи «Кондиционирование жилых зданий в Revit»',
  ],
  ['zapisi-otoplenie-zhilyh-zdaniy-revit', 'Онлайн курс в записи «Отопление жилых зданий в Revit»'],
  [
    'zapisi-razrabotka-razdela-eom-autodesk-revit',
    'Онлайн курс в записи «Разработка раздела ЭОМ в Autodesk Revit»',
  ],
  [
    'ot-razrabotchika-zapisi-platforma-nanocad-avtomatizaciya',
    'Онлайн курс от разработчика в записи "Платформа nanoCAD. Автоматизация в проектировании"',
  ],
  [
    'ot-razrabotchika-zapisi-platforma-nanocad-modul-mehanika',
    'Онлайн курс от разработчика в записи "Платформа nanoCAD. Модуль "Механика"',
  ],
  [
    'ot-razrabotchika-zapisi-platforma-nanocad-modul-spds',
    'Онлайн курс от разработчика в записи "Платформа nanoCAD. Модуль "СПДС"',
  ],
  ['autodesk-civil-3d-zheleznye-dorogi', 'Онлайн курс Autodesk Civil 3D. Железные дороги'],
  [
    'revit-modelirovanie-arhitekturnyh-konstruktivnyh-inzhenernyh',
    'Онлайн курс Revit. Моделирование архитектурных, конструктивных и инженерных разделов по облакам точек',
  ],
  ['seminar-vse-o-sovmestnoy-rabote-revit', 'Онлайн семинар «Всё о совместной работе в Revit»'],
  ['seminar-sozdanie-sistemy-pozharotusheniya', 'Онлайн семинар «Создание системы пожаротушения»'],
  [
    'ekspress-inzhener-pto-stroitelstve-teplovyh-setey',
    'Онлайн экспресс-курс «Инженер ПТО в строительстве тепловых сетей»',
  ],
  [
    'proektirovanie-inzhenernyh-setey-civil-3d-iteris-seti',
    'Проектирование инженерных сетей в Civil 3D (+ Итерис-сети)',
  ],
  [
    'raschet-konstrukciy-zdaniy-sisteme-evrokodov-en-1992-1993',
    'Расчет конструкций зданий по системе еврокодов EN 1992-1993 с применением комплекса Autodesk Robot Structural Analysis Professional',
  ],
  [
    'sertifikaciya-autodesk-certified-professional-acp',
    'Сертификация Autodesk Certified Professional (ACP)',
  ],
  [
    'specialnyy-revit-metallicheskie-konstrukcii',
    'Специальный курс «Revit. Металлические конструкции»',
  ],
  [
    'specialnyy-revit-proektirovanie-konstrukciy-lep',
    'Специальный курс Revit проектирование конструкций ЛЭП',
  ],
  ['autodesk-revit-architecture-rasshirennyy', 'Autodesk Revit Architecture. Расширенный курс'],
  ['bim-manager', 'Курс «BIM-manager»'],
  ['praktikum-autodesk-revit-structure', 'Онлайн практикум «Autodesk Revit Structure»'],
  [
    'ochnyy-raschet-normam-sp-rk-en-pk-lira-fem-prodvinutyy',
    'Очный курс «Расчет по нормам СП РК EN в ПК LIRA-FEM» продвинутый уровень',
  ],
  [
    'speckurs-revit-proektirovanie-konstrukciy-lep',
    'Спецкурс Revit проектирование конструкций ЛЭП',
  ],
  [
    'autodesk-civil-3d-inzhenerno-geodezicheskie-geologicheskie',
    'Онлайн курс «Autodesk Civil 3D. Инженерно-геодезические и геологические изыскания»',
  ],
  [
    'proektirovanie-avtomobilnyh-dorog-autodesk-civil-3d',
    'Онлайн курс «Проектирование автомобильных дорог в Autodesk Civil 3D»',
  ],
  [
    'seminar-dynamo-proektirovschikov-avtomatizaciya-zadach',
    'Онлайн семинар «Dynamo для проектировщиков: автоматизация задач в Autodesk Revit»',
  ],
  [
    'osnovy-proektirovaniya-stalnyh-konstrukciy-sp-rk-en-1993-1-1',
    'Онлайн курс «Основы проектирования стальных конструкций по СП РК EN 1993-1-1:2005/2011 (Eurocode 3)»',
  ],
  [
    'osnovy-proektirovaniya-zhelezobetonnyh-konstrukciy-sp-rk-en',
    'Онлайн курс «Основы проектирования железобетонных конструкций по СП РК EN 1992-1-1:2004/2011 (Eurocode 2)»',
  ],
  [
    'inzhener-pto-proektnaya-ispolnitelnaya-dokumentaciya-chtenie',
    'Онлайн курс «Инженер ПТО: проектная и исполнительная документация, чтение сметной документации»',
  ],
  ['bim-koordinator', 'Онлайн курс «BIM-координатор»'],
  [
    'ekspress-razrabotka-proektov-organizacii-stroitelstva',
    'Онлайн экспресс-курс «Разработка проектов организации строительства с применением программного комплекса «АККОРД ПОС»',
  ],
]

/** Проставить уровень пустым курсам из списка «адрес, название». */
async function setLevel(
  db: MigrateUpArgs['db'],
  level: 'start' | 'working',
  list: [string, string][],
) {
  const slugs = sql.join(
    list.map(([slug]) => sql`${slug}`),
    sql`, `,
  )
  const titles = sql.join(
    list.map(([, title]) => sql`${title}`),
    sql`, `,
  )
  await db.execute(sql`
    UPDATE "courses" SET "level" = ${level}::"enum_courses_level"
    WHERE "level" IS NULL AND ("slug" IN (${slugs}) OR "id" IN (
      SELECT "_parent_id" FROM "courses_locales" WHERE "_locale" = 'ru' AND "title" IN (${titles})
    ))`)
}

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await setLevel(db, 'start', START)
  await setLevel(db, 'working', WORKING)
}

/** Откат ничего не стирает: уровни могли поправить вручную. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
