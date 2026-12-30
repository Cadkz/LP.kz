import type { AdminViewServerProps, Payload } from 'payload'
import { astanaToday, scheduleEditUrl } from '@/domain/courseSchedule.mjs'
import { dateToDay, dayToDate, saleState } from '@/domain/launchSync.mjs'
import { formatDateTime, formatKzt } from '@/lib/format'
import { type ScheduleState, scheduleState } from '@/lib/schedule'
import { AdminAction } from '../AdminAction/AdminAction'
import { AdminPage, adminPageStyles as styles } from '../AdminPage/AdminPage'
import { AdminTable } from '../AdminTable/AdminTable'

const STATE_LABELS = {
  sale: 'Запись открыта',
  reserve: 'Резерв (старт позже 3 месяцев)',
  running: 'Идёт / набор закрыт',
  hidden: 'Скрыт',
} as const

const edit = (id: number) => `/admin/collections/launches/${id}`
const day = (value: string | null | undefined) => dateToDay(value).split('-').reverse().join('.')

async function launchRows(payload: Payload) {
  const today = astanaToday()
  const { docs } = await payload.find({
    collection: 'launches',
    where: {
      or: [
        { end: { greater_than_equal: dayToDate(today) } },
        { manualEdit: { equals: true } },
        { missing: { equals: true } },
      ],
    },
    sort: 'start',
    pagination: false,
    depth: 1,
    overrideAccess: true,
    select: {
      label: true,
      code: true,
      titleInSheet: true,
      course: true,
      start: true,
      end: true,
      status: true,
      earlySale: true,
      manualEdit: true,
      missing: true,
      price: true,
      teacherName: true,
      trainer: true,
    },
  })
  return { docs, today }
}

function Report({ state }: { state: ScheduleState }) {
  const r = state.report
  if (!r) return null
  return (
    <ul className={styles.facts}>
      <li>Новых групп: {r.created}</li>
      <li>Обновлено: {r.updated}</li>
      <li>Без изменений: {r.unchanged}</li>
      <li>Изменены вручную (таблица не трогает): {r.manual}</li>
      <li>Пропали из таблицы: {r.missing}</li>
      {r.newCourses.length > 0 && <li>Новые курсы по таблице: {r.newCourses.join('; ')}</li>}
      {r.prices.length > 0 && (
        <li>
          Цены курсов по таблице:{' '}
          {r.prices.map((p) => `${p.title} — ${formatKzt(p.after)}`).join('; ')}
        </li>
      )}
      {r.errors.length > 0 && <li>Ошибки: {r.errors.join('; ')}</li>}
    </ul>
  )
}

/**
 * «Расписание курсов» в админке: когда и как прочиталась Google-таблица, кнопка «Прочитать
 * сейчас», итог последней синхронизации и ближайшие группы с их статусом на сайте.
 */
export async function ScheduleView(props: AdminViewServerProps) {
  return (
    <AdminPage {...props} title="Расписание курсов">
      {async ({ payload }) => {
        const [state, { docs, today }] = await Promise.all([
          scheduleState(payload).catch(() => null),
          launchRows(payload),
        ])
        const noCourse = docs.filter((doc) => !doc.course && !doc.missing)
        return (
          <>
            <p className={styles.lead}>
              Даты групп приходят из{' '}
              <a
                href={scheduleEditUrl(process.env.COURSE_SCHEDULE_URL)}
                target="_blank"
                rel="noreferrer"
              >
                Google-таблицы «Расписание курсов»
              </a>
              : сайт читает её сам раз в сутки ночью (02:37 по Астане) и по кнопке ниже. Группа
              узнаётся по коду. Поправленная в админке получает пометку «Изменено вручную», и
              таблица её больше не перезаписывает. Пропавшая из таблицы — скрывается с сайта, но не
              удаляется. Имя тренера сайт показывает, только если у него есть включённая карточка в
              разделе «Тренеры»: остальные имена остаются в таблице и здесь.
            </p>
            <p className={state?.error ? styles.error : styles.note}>
              {state?.fetchedAt
                ? `Прочитана ${formatDateTime(state.fetchedAt)}, строк с группами: ${state.rows}.`
                : 'Таблица ещё ни разу не прочиталась — нажмите «Прочитать сейчас».'}{' '}
              {state?.error
                ? `Последняя попытка ${formatDateTime(state.triedAt)} не удалась: ${state.error}.`
                : ''}
            </p>
            <AdminAction
              url="/api/admin/schedule"
              action="read"
              label="Прочитать сейчас"
              busyLabel="Читаю таблицу…"
            />
            {state && <Report state={state} />}
            <AdminTable
              id="launches-no-course"
              title={`Группы без курса на сайте: ${noCourse.length}`}
              note="Курс не нашёлся ни по ссылке «Программа курса», ни по названию. Откройте группу и выберите курс — или впишите название из таблицы в «Другие названия» курса, и при следующем чтении он найдётся сам."
              head={['Группа', 'Название в таблице', 'Начало']}
              rows={noCourse.map((doc) => [
                <a key="l" href={edit(doc.id)}>
                  {doc.code || 'без кода'}
                </a>,
                doc.titleInSheet ?? '—',
                day(doc.start),
              ])}
              empty="Все группы связаны с курсами."
            />
            <AdminTable
              id="launches-list"
              title={`Ближайшие группы и с пометками: ${docs.length}`}
              head={['Группа', 'Курс', 'Даты', 'Тренер', 'Цена', 'На сайте', 'Пометки']}
              rows={docs.map((doc) => {
                const course = doc.course && typeof doc.course === 'object' ? doc.course : null
                const trainer = doc.trainer && typeof doc.trainer === 'object' ? doc.trainer : null
                const marks = [
                  doc.manualEdit && 'изменено вручную',
                  doc.missing && 'нет в таблице',
                  doc.earlySale && 'продажа открыта раньше',
                ].filter(Boolean)
                return [
                  <a key="l" href={edit(doc.id)}>
                    {doc.code || 'без кода'}
                  </a>,
                  course?.title ?? '—',
                  `${day(doc.start)} – ${day(doc.end)}`,
                  trainer?.status === 'published'
                    ? trainer.title
                    : doc.teacherName
                      ? `${doc.teacherName} — на сайте имени нет`
                      : '—',
                  doc.price ? formatKzt(doc.price) : '—',
                  STATE_LABELS[saleState(doc, today)],
                  marks.join(', ') || '—',
                ]
              })}
              empty="Групп пока нет — нажмите «Прочитать сейчас»."
            />
          </>
        )
      }}
    </AdminPage>
  )
}
