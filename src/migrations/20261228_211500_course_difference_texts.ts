import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * «Чем отличается» у похожих курсов (аудит 28.12.2026, № 17) — только то, что есть в программе, «Чему
 * научитесь» и результате самого курса на 29.12.2026. Часов и цен здесь нет: они рядом в карточке и
 * меняются отдельно. Без строки — курсы, у которых похожих нет, название уже всё говорит или программы
 * на сайте нет (civil-3d-geodeziya). Заодно — «Как проходит обучение» для очной группы (№ 24). Только
 * пустые поля: вписанное в админке не меняем.
 */
const DIFFERENCE: Record<string, string> = {
  // Revit: архитектура и интерьеры
  'autodesk-revit-arhitektora':
    'с нуля и до визуализации: кроме здания — генплан, помещения, свет и материалы.',
  'praktikum-revit-arhitektora':
    'практикум из упражнений: свои семейства окон, шаблон кладочного плана, рабочие наборы.',
  'praktikum-autodesk-revit-arhitektura':
    'практикум с упором на листы и общую работу: в одном файле и между отделами.',
  'revit-arhitektora-revit-architecture':
    'с нуля и подробно об основах: виды, размеры и зависимости, группы, связанные модели.',
  'revit-architecture-bazovyy-uroven':
    'базовые инструменты: несущие колонны и балки, витражи, лестницы, пандусы, помещения и зоны.',
  'autodesk-revit-architecture-rasshirennyy':
    'только сложное: многоуровневые лестницы, мансарды, нестандартные витражи, концептуальные формы.',
  'autodesk-revit-architecture-2027':
    'с нуля: есть варианты конструкций, виды узлов, камеры и адаптивные компоненты.',
  'autodesk-revit-arhitekturnye-interery':
    'интерьер по чертежам DWG: перегородки из гипсокартона с каркасом и работа со стадиями.',
  'autodesk-revit-dizayn-interera':
    'интерьер с отделкой: развёртки помещений, цветовое зонирование и рендер.',
  'autodesk-revit-kombinirovannyy':
    'три раздела одного здания: архитектура, конструкции с армированием, водоснабжение и вентиляция.',
  // Revit: конструкции
  'praktikum-autodesk-revit-structure':
    'практикум: фундаменты, армирование, свои семейства и общая работа в файле-хранилище.',
  'autodesk-revit-structure-2027':
    'железобетон и металл: фермы, нагрузки на аналитическую модель, приямки и ниши, шаблон ADSK.',
  'autodesk-revit-structure':
    'подробно об основах: виды и видимость, раскосы, аналитическая модель, маркировка арматуры.',
  'autodesk-revit-konstruktiv':
    'конструктив с нуля: балочные системы, армирование и общая работа с другими отделами.',
  'specialnyy-revit-metallicheskie-konstrukcii':
    'только металл: профили и пластины своими семействами, прогоны, фермы, базы колонн.',
  'intensiv-rabota-metallicheskimi-konstrukciyami-km-uzly':
    'короткий интенсив: каркас по заданию в DWG, узлы КМ и своя библиотека узлов.',
  // Revit: инженерные сети
  'autodesk-revit-mep-ov-vk-osnovy':
    'с нуля и с расчётами: тепловые нагрузки, потери давления, проверка на коллизии.',
  'praktikum-autodesk-revit-ov-vk':
    'практикум: нагрузки по пространствам, связь с разделами АР и КР, обмен через DWG и IFC.',
  'autodesk-revit-mep-ov-vk-2027':
    'с нуля: сначала упражнения на трубы и воздуховоды, потом проект в шаблоне ADSK.',
  'autodesk-revit-mep-elektrika-slabotochnye-seti':
    'с нуля: силовая сеть, освещение, сигнализация и СКС, однолинейные схемы и кабельный журнал.',
  'elektrosnabzhenie-osveschenie-molniezaschita-slabotochnye':
    'проверка освещения по помещениям, системы АПС и СОУЭ, своё семейство слаботочного прибора.',
  'autodesk-revit-mep-slabotochnye-seti':
    'только слаботочные сети: пожарная сигнализация и структурированная кабельная сеть.',
  'zapisi-razrabotka-razdela-eom-autodesk-revit':
    'в записи, раздел ЭОМ жилого дома: щиты, контур заземления и схема ГРЩ.',
  // Revit: облака точек
  'revit-modelirovanie-inzhenernyh-razdelov-oblakam-tochek':
    'по облакам точек — только инженерные системы: ОВ, ВК, ЭОМ и СС.',
  'revit-modelirovanie-arhitekturnogo-konstruktivnogo-razdelov':
    'по облакам точек — только разделы АР и КР, без инженерных систем.',
  'revit-modelirovanie-arhitekturnyh-konstruktivnyh-inzhenernyh':
    'по облакам точек — сразу АР, КР, ОВ и ВК, с координационным файлом.',
  // BIM
  'polnyy-bim-menedzher':
    'вся работа менеджера: BIM-стандарт, семейства, Navisworks, рабочие процессы, введение в Dynamo.',
  'bim-menedzhment-nachalnyy-uroven':
    'начальный уровень: стандарты, общие координаты, проверка моделей и Revit Server.',
  'bim-menedzhment-uglublennyy':
    'углублённо: среда общих данных, сложные семейства, библиотеки компонентов и автоматизация.',
  'bim-manager':
    'об организации проекта: требования к модели, роли участников, обмен моделями и коллизии.',
  'bim-koordinator':
    'для координатора: сводная модель, контроль семейств и координационные совещания.',
  'autodesk-navisworks':
    'сводная модель из разных программ: форматы, единицы, общие координаты и отчёты о пересечениях.',
  'autodesk-navisworks-bystryy-start':
    'кроме пересечений — график строительства, подсчёт объёмов и анимация.',
  // Civil 3D
  'autodesk-civil-3d':
    'общий курс программы: кроме рельефа и трасс — участки, вертикальная планировка, самотечные сети.',
  'autodesk-civil-3d-osnovy':
    'основы: рельеф, трассы, трубопроводная сеть, быстрые ссылки и подсчёт объёмов.',
  'proektirovanie-avtomobilnyh-dorog-autodesk-civil-3d':
    'дорога с перекрёстком: объёмы работ и чертёж организации движения.',
  'civil-3d-proektirovanie-avtomobilnyh-dorog':
    'дорога с виражами, бермами и площадками, разбивочный план и картограмма земляных масс.',
  'civil-3d-genplan':
    'раздел ГП целиком: горизонтальная и вертикальная планировка, озеленение, ведомости.',
  'autodesk-civil-3d-proektirovanie-generalnyh-planov':
    'только вертикальная планировка: метод структурных линий, откосы и план земляных масс.',
  'autodesk-civil-3d-inzhenerno-geodezicheskie-geologicheskie':
    'рельеф и геология: скважины, геологические колонки и разрезы, линзы, 3D-тела грунта.',
  'civil-3d-inzhenernaya-geodeziya-geologiya':
    'от полевого журнала и теодолитных ходов до топоплана, есть работа с облаками точек.',
  'sovremennaya-obrabotka-inzhenerno-geodezicheskih-izyskaniy':
    'начинается со съёмки GNSS RTK: настройка прибора, проверка измерений, потом CAD.',
  'autodesk-civil-3d-zheleznye-dorogi':
    'весь путь проекта железной дороги: от поверхности и трассы до ведомостей и печати.',
  'autodesk-civil-3d-zheleznye-dorogi-uglublennyy':
    'углублённо: нормы, пример станции, свои конструкции пути и Dynamo для Civil 3D.',
  'autodesk-subassembly-composer-zheleznye-dorogi-uglublennyy':
    'только Subassembly Composer: рельсы, балластная призма, канавы и дренаж.',
  'autodesk-civil-3d-proektirovanie-vneshnih-setey-uglublennyy':
    'самотечная канализация и наружное освещение: колодцы, кабель, опоры.',
  'proektirovanie-inzhenernyh-setey-civil-3d-iteris-seti':
    'ливневая канализация, водопровод и теплосеть: каналы, траншеи и котлованы.',
  // Расчёт конструкций
  'raschet-pk-lira-fem-soglasno-evronormam-sp-rk-en-prodvinutyh':
    'сложные здания: модель грунта и осадки, ветер, общая устойчивость, сейсмика.',
  'ochnyy-raschet-normam-sp-rk-en-pk-lira-fem-prodvinutyy':
    'плиты на грунте и с рёбрами, продавливание, металлический каркас, Книга отчётов.',
  'raschet-pk-lira-fem-soglasno-eurocodes-sp-rk-en-uroven':
    'по задачам: ферма, плиты, рама и многоэтажное здание, металл — в СТК-САПР.',
  'raschet-pk-lira-fem-soglasno-evronormam-sp-rk-en-nulya':
    'с нуля и подробно о расчётной схеме: типы нагрузок, проверка перед расчётом, отчёт.',
  'raschet-pk-lira-fem-soglasno-evronormam-sp-rk-en':
    'балки, фермы, рамы и здание; расчётные схемы — в LIRA-FEM и LIRA-CAD.',
  'scad-office': 'схемы из стержней и пластин, подбор сечений и программа АРБАТ.',
  'formirovanie-raschetnyh-shem-analiz-rezultatov-rascheta':
    'по СП РК EN: железобетон и металл, коэффициенты постели в программе КРОСС.',
  // 1С, сметы, ПТО
  '1s-buhgalteriya': 'весь учёт: зарплата, виртуальный склад, СНТ и ЭСФ, налоги и отчётность.',
  '1s-predpriyatie-8-buhgalteriya-kazahstana-prakticheskoe':
    'учёт одного предприятия на сквозном примере: производство, основные средства, закрытие периода.',
  'osnovy-smetnogo-dela-ispolzovaniem-smetnoy-sistemy-avs':
    'сметы в программе АВС: дефектная ведомость, сводный расчёт, акты и справки.',
  'razrabotka-smet-ispolzovaniem-bim': 'сметы по BIM-модели Revit с базой знаний АВС.',
  'inzhener-pto-proektnaya-ispolnitelnaya-dokumentaciya-chtenie':
    'чертежи, подсчёт объёмов, чтение смет и исполнительная документация.',
  'ekspress-inzhener-pto-stroitelstve-teplovyh-setey':
    'только тепловые сети: графики работ, заявки на материалы, накопительная ведомость.',
  // AutoCAD, nanoCAD, 3ds Max
  'autocad-osnovy-raboty': 'с нуля: точное черчение, слои, блоки, размеры и печать в PDF.',
  'autocad-rasshirennye-vozmozhnosti':
    'для тех, кто уже чертит: динамические блоки, связь с Excel, внешние ссылки.',
  'autocad-3d-modelirovanie-vizualizaciya':
    '3D-модели: тела и поверхности, материалы и свет, чертежи по модели.',
  'platforma-nanocad': 'от первых отрезков до динамических блоков: рамка и штамп, растры, печать.',
  'ot-razrabotchika-zapisi-platforma-nanocad-bazovyy':
    'уроки разработчика в записи: таблицы, атрибуты блоков, внешние ссылки.',
  'osnovy-3ds-max': 'с нуля в 3ds Max: моделирование, материалы, свет; рендер в ART и Arnold.',
  'vizualizaciya-3ds-max-v-ray-ispolzovaniem-unreal-engine-5':
    'сначала 3ds Max и V-Ray, потом перенос проекта в Unreal Engine 5.',
  'unreal-engine-5-vizualizaciya-interera':
    'только Unreal Engine 5: свет Lumen, библиотека Megascans, фото и видео.',
}

/** Начало общего текста шага → текст для очной группы. Класс с компьютерами — со страницы «Компаниям». */
const OFFLINE: [start: string, text: string][] = [
  [
    'До первого занятия дадим лицензию',
    'Занимаемся в классе с компьютерами в Астане. Лицензию на программу даём мы — на время обучения.',
  ],
  [
    'Занятия идут онлайн, вживую.',
    'Занятия идут очно, в учебном центре в Астане. Тренер показывает на своём экране, вы делаете то же на своём и сразу задаёте вопросы.',
  ],
]

export async function up({ db }: MigrateUpArgs): Promise<void> {
  for (const [slug, text] of Object.entries(DIFFERENCE))
    await db.execute(
      sql`update courses_locales l set difference = ${text}
          from courses c
          where c.id = l._parent_id and c.slug = ${slug} and l._locale = 'ru'
            and coalesce(l.difference, '') = ''`,
    )
  for (const [start, text] of OFFLINE)
    await db.execute(
      sql`update course_page_how_it_works_locales set text_offline = ${text}
          where _locale = 'ru' and text like ${`${start}%`} and coalesce(text_offline, '') = ''`,
    )
}

/** Столбцы убирает 20261228_210944_course_difference. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
