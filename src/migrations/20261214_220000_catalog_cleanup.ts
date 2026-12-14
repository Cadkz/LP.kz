import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'
import type { Payload, PayloadRequest, Where } from 'payload'

/**
 * Наведение порядка в каталоге по аудиту навигации 14.12.2026 (владелец: «сделай»).
 *
 * 1. Программы (ПО): у курсов Revit и Civil 3D стояла ещё общая «Autodesk» — в фильтре было и
 *    «Autodesk», и «Autodesk Revit». «Autodesk» скрыта, у каждого курса — конкретная программа.
 *    Названия короче и как пишут производители: AutoCAD, SolidWorks, nanoCAD, Revit, 3ds Max,
 *    SCAD Office. Новые программы: Navisworks, Inventor, Fusion 360 (раньше у этих курсов стоял
 *    AutoCAD или ничего).
 * 2. Темы: «Онлайн-курсы для проектировщиков» — формат, а не тема; «Бесплатные курсы и семинары» —
 *    без курсов. Обе скрыты. Новые темы: «Расчёт конструкций», «Изыскания, генплан и дороги»,
 *    «Сметы и ПТО». Каждому курсу — одна настоящая тема (раньше у 60 курсов темы не было).
 * 3. «Популярный курс» — у 11 главных курсов разных направлений с ближайшими датами.
 *
 * Записи ищутся по ключу переноса и адресу: на базе без этих записей (пустой, демо) миграция ничего
 * не ломает и пропускает то, чего нет. Дальше всё правится в админке. Откат не восстанавливает
 * прежние темы и программы — они не сохраняются.
 */

type Req = Partial<PayloadRequest>
const ru = { locale: 'ru' as const, overrideAccess: true }

/** Программы: ключ переноса со старого l-p.kz или адрес новой → название, порядок, обложка. */
const SOFTWARE = {
  revit: { key: 'lp-pr-173', title: 'Revit', order: 10 },
  autocad: { key: 'lp-pr-174', title: 'AutoCAD', order: 20 },
  civil: { key: 'lp-pr-176', title: 'Civil 3D', order: 30 },
  nanocad: { key: 'lp-pr-178', title: 'nanoCAD', order: 40 },
  navisworks: { slug: 'navisworks', title: 'Navisworks', order: 50, cover: 'c14' },
  max: { key: 'lp-pr-175', title: '3ds Max', order: 60 },
  lira: { key: 'lp-pr-177', title: 'LIRA-FEM', order: 70 },
  scad: { key: 'lp-pr-131', title: 'SCAD Office', order: 80 },
  avs: { key: 'lp-pr-214', title: 'АВС-KZ', order: 90 },
  solidworks: { key: 'lp-pr-218', title: 'SolidWorks', order: 100 },
  inventor: { slug: 'inventor', title: 'Inventor', order: 110, cover: 'c10' },
  fusion: { slug: 'fusion-360', title: 'Fusion 360', order: 120, cover: 'c10' },
  onec: { key: 'lp-pr-217', title: '1С', order: 130 },
} as const

/** Общая «Autodesk» — скрыть: у курсов теперь конкретные программы. */
const HIDDEN_SOFTWARE = ['lp-pr-29']

const TOPICS = {
  bim: { key: 'lp-th-141', title: 'BIM-технологии', order: 10 },
  graphics: { key: 'lp-th-38', title: 'Графика и системы проектирования', order: 20 },
  calc: { slug: 'raschet-konstrukciy', title: 'Расчёт конструкций', order: 30, cover: 'c4' },
  survey: {
    slug: 'izyskaniya-genplan-dorogi',
    title: 'Изыскания, генплан и дороги',
    order: 40,
    cover: 'c7',
  },
  estimate: { slug: 'smety-pto', title: 'Сметы и ПТО', order: 50, cover: 'c12b' },
  mech: { key: 'lp-th-216', title: 'Машиностроение', order: 60 },
  onec: { key: 'lp-th-37', title: '1С: Предприятие 8', order: 70 },
} as const

/** «Онлайн-курсы для проектировщиков» (формат) и «Бесплатные курсы и семинары» (пустая). */
const HIDDEN_TOPICS = ['lp-th-184', 'lp-th-154']

type S = keyof typeof SOFTWARE
type T = keyof typeof TOPICS

/** Курс (адрес) → тема и программы. */
const COURSES: Record<string, [T, S[]]> = {
  // BIM: Revit, Navisworks, BIM-менеджмент, nanoCAD BIM, Tekla, ArchiCAD, Advance Steel
  'autodesk-revit-mep-elektrika-slabotochnye-seti': ['bim', ['revit']],
  'autodesk-revit-arhitektora': ['bim', ['revit']],
  'polnyy-bim-menedzher': ['bim', ['revit']],
  'praktikum-autodesk-revit-structure': ['bim', ['revit']],
  'autodesk-revit-mep-ov-vk-osnovy': ['bim', ['revit']],
  'praktikum-autodesk-revit-ov-vk': ['bim', ['revit']],
  'autodesk-revit-structure-2027': ['bim', ['revit']],
  'praktikum-revit-arhitektora': ['bim', ['revit']],
  'seminar-dynamo-proektirovschikov-avtomatizaciya-zadach': ['bim', ['revit']],
  'elektrosnabzhenie-osveschenie-molniezaschita-slabotochnye': ['bim', ['revit']],
  'seminar-sozdanie-sistemy-ventilyacii': ['bim', ['revit']],
  'praktikum-autodesk-revit-arhitektura': ['bim', ['revit']],
  'seminar-vozmozhnosti-vlozhennyh-semeystv-revit-dekompoziciya': ['bim', ['revit']],
  'bim-menedzhment-nachalnyy-uroven': ['bim', ['revit']],
  'revit-arhitektora-revit-architecture': ['bim', ['revit']],
  'autodesk-revit-mep-slabotochnye-seti': ['bim', ['revit']],
  'autodesk-revit-structure': ['bim', ['revit']],
  'bim-menedzhment-uglublennyy': ['bim', ['revit']],
  'autodesk-revit-arhitekturnye-interery': ['bim', ['revit']],
  'zapisi-razrabotka-razdela-eom-autodesk-revit': ['bim', ['revit']],
  'seminar-sozdanie-sistemy-pozharotusheniya': ['bim', ['revit']],
  'intensiv-rabota-metallicheskimi-konstrukciyami-km-uzly': ['bim', ['revit']],
  'zapisi-otoplenie-zhilyh-zdaniy-revit': ['bim', ['revit']],
  'autodesk-revit-kak-razrabatyvat-plaginy-c-pomoschyu-ii-esli': ['bim', ['revit']],
  'autodesk-revit-dizayn-interera': ['bim', ['revit']],
  'seminar-vse-o-sovmestnoy-rabote-revit': ['bim', ['revit']],
  'zapisi-kondicionirovanie-zhilyh-zdaniy-revit': ['bim', ['revit']],
  'zapisi-ventilyaciya-zhilyh-zdaniy-revit': ['bim', ['revit']],
  'autodesk-revit-konstruktiv': ['bim', ['revit']],
  'bim-koordinator': ['bim', ['revit']],
  'bim-manager': ['bim', ['revit']],
  'raschet-ventilyacii-truboprovodov-magicad-revit-mep': ['bim', ['revit']],
  'revit-modelirovanie-inzhenernyh-razdelov-oblakam-tochek': ['bim', ['revit']],
  'autodesk-revit-kombinirovannyy': ['bim', ['revit']],
  'specialnyy-revit-proektirovanie-konstrukciy-lep': ['bim', ['revit']],
  'specialnyy-revit-metallicheskie-konstrukcii': ['bim', ['revit']],
  'osnovy-revit-navisworks-gip-gap': ['bim', ['revit', 'navisworks']],
  'autodesk-revit-architecture-dizayn-interera': ['bim', ['revit']],
  'revit-architecture-bazovyy-uroven': ['bim', ['revit']],
  'revit-modelirovanie-arhitekturnogo-konstruktivnogo-razdelov': ['bim', ['revit']],
  'revit-modelirovanie-arhitekturnyh-konstruktivnyh-inzhenernyh': ['bim', ['revit']],
  'speckurs-revit-proektirovanie-konstrukciy-lep': ['bim', ['revit']],
  'autodesk-revit-architecture-rasshirennyy': ['bim', ['revit']],
  'autodesk-revit-architecture-2027': ['bim', ['revit']],
  'autodesk-revit-mep-ov-vk-2027': ['bim', ['revit']],
  'autodesk-navisworks': ['bim', ['navisworks']],
  'autodesk-navisworks-bystryy-start': ['bim', ['navisworks']],
  'proektirovanie-nanocad-bim-elektro': ['bim', ['nanocad']],
  'ot-razrabotchika-zapisi-nanocad-bim-ops': ['bim', ['nanocad']],
  'ot-razrabotchika-zapisi-nanocad-bim-konstrukcii': ['bim', ['nanocad']],
  'ot-razrabotchika-zapisi-nanocad-bim-sks-bazovyy': ['bim', ['nanocad']],
  'tekla-structures-km-kzh': ['bim', []],
  'autodesk-advance-steel-bazovyy': ['bim', []],
  archicad: ['bim', []],
  'vvodnyy-timso': ['bim', []],
  // Графика: AutoCAD, nanoCAD, 3ds Max, визуализация, трубопроводы
  'autocad-osnovy-raboty': ['graphics', ['autocad']],
  'autocad-rasshirennye-vozmozhnosti': ['graphics', ['autocad']],
  'autocad-3d-modelirovanie-vizualizaciya': ['graphics', ['autocad']],
  'kompleksnyy-autocad-p-id-autocad-plant-3d': ['graphics', ['autocad']],
  'platforma-nanocad': ['graphics', ['nanocad']],
  'ot-razrabotchika-zapisi-platforma-nanocad-modul-spds': ['graphics', ['nanocad']],
  'ot-razrabotchika-zapisi-platforma-nanocad-osnovy-3d': ['graphics', ['nanocad']],
  'ot-razrabotchika-zapisi-platforma-nanocad-bazovyy': ['graphics', ['nanocad']],
  'ot-razrabotchika-zapisi-platforma-nanocad-modul-mehanika': ['graphics', ['nanocad']],
  'ot-razrabotchika-zapisi-platforma-nanocad-avtomatizaciya': ['graphics', ['nanocad']],
  'osnovy-3ds-max': ['graphics', ['max']],
  'vizualizaciya-3ds-max-v-ray-ispolzovaniem-unreal-engine-5': ['graphics', ['max']],
  'unreal-engine-5-vizualizaciya-interera': ['graphics', ['max']],
  'model-studio-cs-truboprovody': ['graphics', []],
  // Расчёт конструкций: ЛИРА, SCAD, Eurocode, Robot, обследование
  'raschet-pk-lira-fem-soglasno-evronormam-sp-rk-en-prodvinutyh': ['calc', ['lira']],
  'osnovy-proektirovaniya-zhelezobetonnyh-konstrukciy-sp-rk-en': ['calc', ['lira']],
  'praktika-sozdaniya-cifrovyh-modeley-zdaniy-sooruzheniy': ['calc', ['lira']],
  'raschet-pk-lira-fem-soglasno-eurocodes-sp-rk-en-uroven': ['calc', ['lira']],
  'osnovy-proektirovaniya-stalnyh-konstrukciy-sp-rk-en-1993-1-1': ['calc', ['lira']],
  'vizualnoe-instrumentalnoe-obsledovanie-zdaniy-sooruzheniy': ['calc', ['lira']],
  'ochnyy-raschet-normam-sp-rk-en-pk-lira-fem-prodvinutyy': ['calc', ['lira']],
  'raschet-pk-lira-fem-soglasno-evronormam-sp-rk-en-nulya': ['calc', ['lira']],
  'raschet-pk-lira-fem-soglasno-evronormam-sp-rk-en': ['calc', ['lira']],
  'zhanadan-bastaushylarga-arnalgan-kr-ezh-en-standarttary': ['calc', ['lira']],
  'scad-office': ['calc', ['scad']],
  'formirovanie-raschetnyh-shem-analiz-rezultatov-rascheta': ['calc', ['scad']],
  'raschet-konstrukciy-zdaniy-sisteme-evrokodov-en-1992-1993': ['calc', []],
  // Изыскания, генплан и дороги: Civil 3D, GeoniCS, ГИС, геодезия
  'civil-3d-genplan': ['survey', ['civil']],
  'autodesk-civil-3d-proektirovanie-vneshnih-setey-uglublennyy': ['survey', ['civil']],
  'autodesk-civil-3d-inzhenerno-geodezicheskie-geologicheskie': ['survey', ['civil']],
  'proektirovanie-avtomobilnyh-dorog-autodesk-civil-3d': ['survey', ['civil']],
  'civil-3d-proektirovanie-avtomobilnyh-dorog': ['survey', ['civil']],
  'autodesk-civil-3d': ['survey', ['civil']],
  'proektirovanie-inzhenernyh-setey-civil-3d-iteris-seti': ['survey', ['civil']],
  'civil-3d-geodeziya': ['survey', ['civil']],
  'autodesk-civil-3d-zheleznye-dorogi': ['survey', ['civil']],
  'autodesk-civil-3d-zheleznye-dorogi-uglublennyy': ['survey', ['civil']],
  'autodesk-subassembly-composer-zheleznye-dorogi-uglublennyy': ['survey', ['civil']],
  'civil-3d-inzhenernaya-geodeziya-geologiya': ['survey', ['civil']],
  'sovremennaya-obrabotka-inzhenerno-geodezicheskih-izyskaniy': ['survey', ['civil']],
  'autodesk-civil-3d-proektirovanie-generalnyh-planov': ['survey', ['civil']],
  'autodesk-civil-3d-osnovy': ['survey', ['civil']],
  'ot-razrabotchika-zapisi-nanocad-geonics': ['survey', ['nanocad']],
  'geonics-plan-zemelnogo-uchastka': ['survey', ['nanocad']],
  'topomatik-robur-inzhenernye-seti': ['survey', []],
  'tektonicheskie-dvizheniya-deformacii-gornyh-porod': ['survey', []],
  'mapinfo-professional-geoinformacionnaya-sistema': ['survey', []],
  // Сметы и ПТО
  'osnovy-smetnogo-dela-ispolzovaniem-smetnoy-sistemy-avs': ['estimate', ['avs']],
  'razrabotka-smet-ispolzovaniem-bim': ['estimate', ['avs']],
  'ekspress-razrabotka-proektov-organizacii-stroitelstva': ['estimate', ['avs']],
  'inzhener-pto-proektnaya-ispolnitelnaya-dokumentaciya-chtenie': ['estimate', []],
  'ekspress-inzhener-pto-stroitelstve-teplovyh-setey': ['estimate', []],
  // Машиностроение
  'effektivnoe-3d-proektirovanie-solidworks-ot-eskiza-do-sborki': ['mech', ['solidworks']],
  'autodesk-inventor': ['mech', ['inventor']],
  'autodesk-inventor-2': ['mech', ['inventor']],
  'autodesk-fusion-360': ['mech', ['fusion']],
  'podhody-k-parametrizacii-rabota-osnovnym-funkcionalom': ['mech', []],
  '3d-skanirovanie-artec-leo-obrabotka-dannyh-artec-studio-20': ['mech', []],
  // 1С
  '1s-buhgalteriya': ['onec', ['onec']],
  '1s-predpriyatie-8-buhgalteriya-kazahstana-prakticheskoe': ['onec', ['onec']],
  '1s-predpriyatie-8-upravlenie-torgovley-kazahstana': ['onec', ['onec']],
}

/** «Популярные курсы» на главной: по одному-два главных курса направления, у всех есть даты. */
const FEATURED = [
  'autocad-osnovy-raboty',
  'autodesk-revit-arhitektora',
  'autodesk-revit-mep-ov-vk-osnovy',
  'autodesk-revit-structure-2027',
  'polnyy-bim-menedzher',
  'civil-3d-genplan',
  'raschet-pk-lira-fem-soglasno-eurocodes-sp-rk-en-uroven',
  'scad-office',
  'osnovy-smetnogo-dela-ispolzovaniem-smetnoy-sistemy-avs',
  'effektivnoe-3d-proektirovanie-solidworks-ot-eskiza-do-sborki',
  '1s-buhgalteriya',
]

type Entry = { key?: string; slug?: string; title: string; order: number; cover?: string }

/** Найти справочник по ключу переноса или адресу; обновить или создать. ID или null. */
async function upsert(
  payload: Payload,
  req: Req,
  collection: 'software' | 'course-topics',
  entry: Entry,
): Promise<number | null> {
  const where: Where = entry.key
    ? { legacyKey: { equals: entry.key } }
    : { slug: { equals: entry.slug } }
  const { docs } = await payload.find({ collection, where, limit: 1, depth: 0, req, ...ru })
  const found = docs[0]
  const data = {
    title: entry.title,
    order: entry.order,
    status: 'published' as const,
    ...(entry.cover && !found?.cover ? { cover: entry.cover as never } : {}),
  }
  if (found) {
    await payload.update({ collection, id: found.id, data, depth: 0, req, ...ru })
    return found.id
  }
  // Программ и тем со старого сайта на этой базе нет (пустая или демо) — новые не создаём.
  if (entry.key) return null
  const created = await payload.create({
    collection,
    data: { ...data, slug: entry.slug },
    depth: 0,
    req,
    ...ru,
  })
  return created.id
}

async function hide(
  payload: Payload,
  req: Req,
  collection: 'software' | 'course-topics',
  keys: string[],
) {
  await payload.update({
    collection,
    where: { legacyKey: { in: keys } },
    data: { status: 'draft' },
    depth: 0,
    req,
    ...ru,
  })
}

export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  // На пустой базе (новая установка, демо без переноса) курсов старого сайта нет — пропускаем.
  const { totalDocs } = await payload.count({
    collection: 'software',
    where: { legacyKey: { exists: true } },
    req,
    overrideAccess: true,
  })
  if (!totalDocs) return

  const software = new Map<string, number>()
  for (const [name, entry] of Object.entries(SOFTWARE)) {
    const id = await upsert(payload, req, 'software', entry)
    if (id !== null) software.set(name, id)
  }
  const topics = new Map<string, number>()
  for (const [name, entry] of Object.entries(TOPICS)) {
    const id = await upsert(payload, req, 'course-topics', entry)
    if (id !== null) topics.set(name, id)
  }
  await hide(payload, req, 'software', HIDDEN_SOFTWARE)
  await hide(payload, req, 'course-topics', HIDDEN_TOPICS)

  const { docs } = await payload.find({
    collection: 'courses',
    where: { slug: { in: Object.keys(COURSES) } },
    pagination: false,
    depth: 0,
    req,
    ...ru,
  })
  for (const course of docs) {
    const plan = course.slug ? COURSES[course.slug] : undefined
    if (!plan) continue
    const [topic, programs] = plan
    const topicId = topics.get(topic)
    await payload.update({
      collection: 'courses',
      id: course.id,
      data: {
        topics: topicId === undefined ? [] : [topicId],
        software: programs.flatMap((name) => software.get(name) ?? []),
        featured: FEATURED.includes(course.slug ?? ''),
      },
      depth: 0,
      req,
      ...ru,
    })
  }
}

export async function down(_args: MigrateDownArgs): Promise<void> {
  // Прежние темы, программы и отметки не хранятся: откат ничего не меняет.
}
