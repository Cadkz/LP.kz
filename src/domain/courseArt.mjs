// @ts-check
// Свои картинки курсов (public/images/covers/courses/<номер>.webp, полоса 5 : 2 на фоне
// --color-ink). Номер — строка таблицы «Обложки курсов l-p.kz»; курсы-двойники («Как у другого
// курса») ссылаются на тот же номер. Есть своя картинка — она важнее картинки направления.

/** Адрес курса → номер картинки. */
const ART = new Map([
  ['autodesk-civil-3d-proektirovanie-vneshnih-setey-uglublennyy', 1], // Онлайн курс «Autodesk Civil 3D. Проектирование внешних сетей
  ['raschet-pk-lira-fem-soglasno-eurocodes-sp-rk-en-uroven', 2], // Онлайн курс «Расчет в ПК LIRA-FEM согласно Eurocodes СП РК E
  ['autodesk-revit-structure-2027', 3], // Autodesk Revit Structure 2027
  ['praktikum-autodesk-revit-ov-vk', 4], // Практикум «Autodesk Revit ОВ и ВК»
  ['autocad-rasshirennye-vozmozhnosti', 5], // Онлайн курс «AutoCAD. Расширенные возможности»
  ['praktikum-revit-arhitektora', 6], // Практикум «Revit для архитектора»
  ['civil-3d-genplan', 7], // Онлайн-курс «Civil 3D. Генплан»
  ['elektrosnabzhenie-osveschenie-molniezaschita-slabotochnye', 8], // Онлайн курс «Электроснабжение, освещение, молниезащита и сла
  ['polnyy-bim-menedzher', 9], // Полный онлайн курс «BIM-менеджер»
  ['tekla-structures-km-kzh', 10], // Онлайн курс «Tekla Structures по КМ и КЖ»
  ['autodesk-advance-steel-bazovyy', 11], // «Autodesk Advance Steel». Базовый курс
  ['autocad-3d-modelirovanie-vizualizaciya', 12], // Онлайн курс «AutoCAD. 3D - моделирование и визуализация»
  ['vizualnoe-instrumentalnoe-obsledovanie-zdaniy-sooruzheniy', 13], // Онлайн курс «Визуальное и инструментальное обследование здан
  ['razrabotka-smet-ispolzovaniem-bim', 14], // Онлайн курс «Разработка смет с использованием BIM»
  ['raschet-pk-lira-fem-soglasno-evronormam-sp-rk-en-prodvinutyh', 15], // Онлайн курс «Расчет в ПК LIRA-FEM согласно Евронормам СП РК
  ['praktika-sozdaniya-cifrovyh-modeley-zdaniy-sooruzheniy', 16], // Онлайн курс «Практика создания цифровых моделей зданий и соо
  ['seminar-sozdanie-sistemy-ventilyacii', 17], // Онлайн семинар «Создание системы вентиляции»
  ['praktikum-autodesk-revit-arhitektura', 18], // Онлайн практикум «Autodesk Revit архитектура»
  ['kompleksnyy-autocad-p-id-autocad-plant-3d', 19], // Комплексный курс «AutoCAD P&ID и AutoCAD Plant 3D»
  ['seminar-vozmozhnosti-vlozhennyh-semeystv-revit-dekompoziciya', 20], // Онлайн семинар «Возможности вложенных семейств в Revit. Деко
  ['scad-office', 21], // Онлайн курс «SCAD office»
  ['1s-predpriyatie-8-buhgalteriya-kazahstana-prakticheskoe', 22], // 1С: Предприятие 8. Бухгалтерия для Казахстана. Практическое
  ['vvodnyy-timso', 23], // Вводный курс в ТИМСО
  ['3d-skanirovanie-artec-leo-obrabotka-dannyh-artec-studio-20', 24], // Курс «3D-сканирование с Artec Leo и обработка данных в Artec
  ['autodesk-navisworks-bystryy-start', 25], // Курс «Autodesk Navisworks. Быстрый старт»
  ['autodesk-navisworks', 26], // Курс «Autodesk Navisworks»
  ['autodesk-revit-arhitekturnye-interery', 27], // Курс «Autodesk Revit Архитектурные интерьеры»
  ['revit-architecture-bazovyy-uroven', 28], // Курс «Revit Architecture. Базовый уровень»
  ['vizualizaciya-3ds-max-v-ray-ispolzovaniem-unreal-engine-5', 29], // Курс визуализация в 3Ds max + V ray с использованием Unreal
  ['osnovy-revit-navisworks-gip-gap', 30], // Курс Основы Revit и Navisworks для ГИП и ГАП
  ['proektirovanie-nanocad-bim-elektro', 31], // Курс Проектирование в nanoCAD BIM Электро
  ['archicad', 32], // Курс ArchiCAD+
  ['autodesk-civil-3d-zheleznye-dorogi-uglublennyy', 33], // Курс Autodesk Civil 3D Железные дороги. Углубленный курс
  ['autodesk-civil-3d-osnovy', 34], // Курс Autodesk Civil 3D. Основы
  ['autodesk-inventor', 35], // Курс Autodesk Inventor
  ['autodesk-subassembly-composer-zheleznye-dorogi-uglublennyy', 36], // Курс Autodesk Subassembly Composer Железные дороги. Углублен
  ['bim-menedzhment-nachalnyy-uroven', 37], // Курс BIM менеджмент. Начальный уровень
  ['bim-menedzhment-uglublennyy', 38], // Курс BIM менеджмент. Углубленный курс
  ['civil-3d-inzhenernaya-geodeziya-geologiya', 39], // Курс Civil 3D Инженерная геодезия и геология
  ['civil-3d-geodeziya', 40], // Курс Civil 3D. Геодезия
  ['civil-3d-proektirovanie-avtomobilnyh-dorog', 41], // Курс Civil 3D. Проектирование автомобильных дорог
  ['unreal-engine-5-vizualizaciya-interera', 42], // Курс Unreal Engine 5 визуализация интерьера
  ['intensiv-rabota-metallicheskimi-konstrukciyami-km-uzly', 43], // Онлайн интенсив «Работа с металлическими конструкциями. КМ узлы»
  ['tektonicheskie-dvizheniya-deformacii-gornyh-porod', 44], // Онлайн курс «Тектонические движения и деформации горных пород»
  ['raschet-ventilyacii-truboprovodov-magicad-revit-mep', 45], // Онлайн курс «Расчёт вентиляции и трубопроводов в MagiCAD для Revit MEP»
  ['sovremennaya-obrabotka-inzhenerno-geodezicheskih-izyskaniy', 46], // Онлайн курс «Современная обработка инженерно-геодезических изысканий…»
  ['topomatik-robur-inzhenernye-seti', 47], // Онлайн курс «Топоматик Robur — Инженерные сети»
  ['autodesk-civil-3d-proektirovanie-generalnyh-planov', 48], // Онлайн курс «Autodesk Civil 3D. Проектирование генеральных планов»
  ['autodesk-fusion-360', 49], // Онлайн курс «Autodesk Fusion 360»
  ['autodesk-revit-konstruktiv', 50], // Онлайн курс «Autodesk Revit – конструктив»
  ['autodesk-revit-architecture-2027', 51], // Онлайн курс «Autodesk Revit Architecture 2027»
  ['autodesk-revit-dizayn-interera', 52], // Онлайн курс «Autodesk Revit. Дизайн интерьера»
  ['autodesk-revit-kak-razrabatyvat-plaginy-c-pomoschyu-ii-esli', 53], // Онлайн курс «Autodesk Revit. Как разрабатывать плагины на C# с помощью ИИ…»
  ['geonics-plan-zemelnogo-uchastka', 54], // Онлайн курс «GeoniCS. План земельного участка»
  ['mapinfo-professional-geoinformacionnaya-sistema', 55], // Онлайн курс «MapInfo Professional»
  ['model-studio-cs-truboprovody', 56], // Онлайн курс «Model Studio CS Трубопроводы»
  ['revit-modelirovanie-arhitekturnogo-konstruktivnogo-razdelov', 57], // Онлайн курс «Revit. Моделирование АР и КР по облакам точек»
  ['revit-modelirovanie-inzhenernyh-razdelov-oblakam-tochek', 58], // Онлайн курс «Revit. Моделирование инженерных разделов по облакам точек»
  ['zapisi-ventilyaciya-zhilyh-zdaniy-revit', 59], // Онлайн курс в записи «Вентиляция жилых зданий в Revit»
  ['zapisi-kondicionirovanie-zhilyh-zdaniy-revit', 60], // Онлайн курс в записи «Кондиционирование жилых зданий в Revit»
  ['ot-razrabotchika-zapisi-platforma-nanocad-modul-mehanika', 65], // nanoCAD. Модуль «Механика» (в записи)
  ['ot-razrabotchika-zapisi-platforma-nanocad-modul-spds', 66], // nanoCAD. Модуль «СПДС» (в записи)
  ['ot-razrabotchika-zapisi-platforma-nanocad-osnovy-3d', 67], // nanoCAD. Основы 3D-моделирования (в записи)
  ['ot-razrabotchika-zapisi-nanocad-bim-konstrukcii', 68], // NanoCAD BIM Конструкции (в записи)
  ['zhanadan-bastaushylarga-arnalgan-kr-ezh-en-standarttary', 2], // Жаңадан бастаушыларға арналған «ҚР ЕЖ EN стандарттары бойынш
  ['raschet-pk-lira-fem-soglasno-evronormam-sp-rk-en', 2], // Курс «Расчет в ПК LIRA-FEM согласно Евронормам СП РК EN» для
  ['raschet-pk-lira-fem-soglasno-evronormam-sp-rk-en-nulya', 2], // Курс «Расчет в ПК LIRA-FEM согласно Евронормам СП РК EN» с н
  ['bim-manager', 9], // Курс «BIM-manager»
  ['autodesk-inventor-2', 35], // Онлайн курс Autodesk Inventor
  ['praktikum-autodesk-revit-structure', 3], // Онлайн практикум «Autodesk Revit Structure»
  ['ochnyy-raschet-normam-sp-rk-en-pk-lira-fem-prodvinutyy', 15], // Очный курс «Расчет по нормам СП РК EN в ПК LIRA-FEM» продвин
  // Двойник № 95 (Revit Architecture – Дизайн интерьера) → № 52; адрес выведен по правилу старого сайта — проверить в админке.
  ['autodesk-revit-architecture-dizayn-interera', 52],
])

/**
 * Своя картинка курса по адресу; нет — null.
 * @param {string | null | undefined} slug
 * @returns {string | null}
 */
export function courseArtSrc(slug) {
  const number = slug ? ART.get(slug) : undefined
  return number ? `/images/covers/courses/${number}.webp` : null
}
