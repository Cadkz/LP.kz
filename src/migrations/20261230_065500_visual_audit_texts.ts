import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'
import { markHeadings } from '../domain/markHeadings.mjs'

/**
 * Визуальный аудит 30.12.2026 (docs/AUDIT-VISUAL.md, № 6 и 20). Слова в текстах не меняются.
 * 1. Новости со старого сайта: подзаголовки, набранные обычным абзацем, — подзаголовками.
 * 2. Тренеры: картинки-заглушки (силуэт с вопросом, фотоаппарат) убираем — вместо них буквы имени. Только
 *    если стоит та самая заглушка: загруженное в админке фото не трогаем.
 * 3. «Кадр фото» у тех, кто снят далеко; уже выбранное в админке не меняем.
 */
const NEWS: Record<string, { sections?: string[]; heads?: string[] }> = {
  'solidworks-proektiruyte-detali-sobirayte-mekhanizmy-vypuskayte-chertezhi': {
    heads: ['Кому подойдет курс?'],
  },
  'vashi-navyki-zasluzhivayut-bolshego-chem-strochka-v-rezyume-v-layn-praktik-poyavilis': {
    heads: ['Что это даёт на практике?', 'Как подготовиться к сертификации?'],
  },
  'bim-obuchenie-dlya-arkhitektorov-i-inzhenerov-uspeyte-osvoit-novye-instrumenty': {
    heads: [
      '7 декабря — Autodesk Revit MEP: ОВ и ВК. Основы',
      '15 декабря — Autodesk Civil 3D. Проектирование внешних сетей (углубленный)',
      '15 декабря — Расчёт в ПК LIRA-FEM согласно Eurocodes СП РК EN. Уровень Essentials',
      '11 января — Autodesk Revit для архитектора',
    ],
  },
  'ot-tsifrovoy-modeli-do-rabochikh-chertezhey-kzh-osvoyte-lira-cad-sapfir-na-praktike': {
    heads: [
      '1. Создавать цифровые модели зданий и сооружений',
      '2. Моделировать конструкции и узлы сопряжения',
      '3. Работать с нагрузками и нормативными параметрами',
      '4. Формировать расчётную схему и КЭ-модель',
      '5. Выполнять расчёт и конструирование железобетонных конструкций',
      '6. Выпускать рабочую документацию',
    ],
  },
  'ochnyy-kurs-3d-skanirovanie-s-artec-leo-i-obrabotka-dannykh-v-artec-studio-20-v-astane': {
    heads: [
      'Что вы сможете после обучения',
      '1. Максимум практики',
      '2. Полный производственный цикл',
      '3. Обучение 3D сканированию без сложного старта',
      '4. Профессиональные сценарии',
      '5. Быстрый результат',
    ],
  },
  'lira-fem-2025-r2-update-1-vazhnye-dorabotki-svay-i-stabilnost-pri-bolshikh-modelyakh': {
    heads: [
      '1. Уточнён расчёт свайных оснований',
      '2. Улучшение импорта IFC и взаимодействия с BIM-данными',
      '3. Оптимизация работы с нагрузками и большими моделями',
      '4. Совместимость и лицензирование',
    ],
  },
  'chaos-vypustila-v-ray-7-1-dlya-blender-novye-vozmozhnosti-dlya-arkhitektorov-i-dizaynerov': {
    heads: [
      '1. Поддержка Geometry Nodes',
      '2. Автоматическая конвертация материалов из Cycles',
      '3. Поддержка Blender 4.5 LTS',
      '4. OpenPBR — единый стандарт материалов',
      '5. Библиотека Chaos Scans в Cosmos',
    ],
  },
  'epic-games-vypustila-samoe-masshtabnoe-obnovlenie-unreal-engine-5-6': {
    heads: [
      '1. Улучшения в Lumen и аппаратном трассировании лучей (HWRT)',
      '2. Обновления в Nanite',
      '3. Интеграция MetaHuman Creator',
      '4. Новый редактор анимаций и Control Rig с физикой',
      '5. Поддержка Morph Targets прямо в редакторе',
      '6. Обновления интерфейса и производительности редактора',
    ],
  },
  'chto-novogo-v-autodesk-revit-2026': {
    sections: [
      'Улучшения составных конструкций',
      'Упрощение размещения стен',
      'Улучшения в оформлении листов',
      'Повышенная гибкость моделирования',
      'Улучшения визуализации и производительности',
      'Работа с топографией',
      'Прочие усовершенствования',
    ],
    heads: [
      'Нет необходимости в основном слое',
      'Создание стен вдоль помещений и линий',
      'Сохранение и применение положения видов',
      'Новая организация составных конструкций',
      'Ускоренная графика (Accelerated Graphics)',
      'Обновления топосолидов',
      'Улучшенное управление связями',
    ],
  },
}

const PLACEHOLDERS: [slug: string, file: string][] = [
  ['chernopyatov-vyacheslav-aleksandrovich', 'bd036a24551c99add4a72f55a8cc4a54.png'],
  ['stepin-kirill', '2a663193c08e85c553e49af2c2097966.jpg'],
]

const ZOOM: Record<'near' | 'close' | 'face', string[]> = {
  face: ['povalyaev-aleksandr'],
  close: [
    'tuleshova-bakytgul-kanatovna',
    'listopad-anna-aleksandrovna',
    'kachurin-ildar-ildarovich',
    'dedova-anna-sergeevna',
    'plyusnin-danil-vyacheslavovich',
    'shagirova-karlygash',
  ],
  near: ['khripunkov-konstantin', 'chilikin-mikhail-igorevich', 'kopytich-viktor-sergeevich'],
}

export async function up({ db }: MigrateUpArgs): Promise<void> {
  for (const [slug, marks] of Object.entries(NEWS)) {
    const { rows } = await db.execute(
      sql`select l.id, l.body from publications_locales l join publications p on p.id = l._parent_id where p.slug = ${slug}`,
    )
    for (const row of rows) {
      const body = typeof row.body === 'string' ? row.body : ''
      const next = markHeadings(body, marks)
      if (next !== body)
        await db.execute(sql`update publications_locales set body = ${next} where id = ${row.id}`)
    }
  }
  for (const [slug, file] of PLACEHOLDERS)
    await db.execute(
      sql`update trainers t set photo_id = null, photo_url = null from media m
          where t.slug = ${slug} and m.id = t.photo_id and m.filename = ${file}`,
    )
  for (const [zoom, slugs] of Object.entries(ZOOM))
    for (const slug of slugs)
      await db.execute(
        sql`update trainers set photo_zoom = ${zoom}::enum_trainers_photo_zoom where slug = ${slug} and photo_zoom is null`,
      )
}

/** Подзаголовки и кадр остаются: слова прежние, фото тренера можно вернуть в админке. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
