import type { Metadata } from 'next'
import { ButtonLink } from '@/components/Button/Button'
import { EmptyState } from '@/components/EmptyState/EmptyState'
import { PageIntro } from '@/components/PageIntro/PageIntro'
import { PageShell } from '@/components/PageShell/PageShell'
import { ScheduleCalendar } from '@/components/ScheduleCalendar/ScheduleCalendar'
import { ScheduleFilter } from '@/components/ScheduleFilter/ScheduleFilter'
import { ScheduleList } from '@/components/ScheduleList/ScheduleList'
import { parseMonth, shiftMonth } from '@/domain/calendar.mjs'
import { astanaToday } from '@/domain/courseSchedule.mjs'
import { scheduleFilter, scheduleHref, scheduleOptions } from '@/domain/scheduleFilter.mjs'
import { scheduleMonths, scheduleParts } from '@/domain/scheduleMonths.mjs'
import { schedulePrograms } from '@/domain/schedulePrograms.mjs'
import { getCatalog, getLaunches } from '@/lib/catalog'
import { pageMetadata } from '@/lib/seo'
import { getTrainerPhotos } from '@/lib/trainers'

export const metadata: Metadata = pageMetadata({
  title: 'Расписание курсов',
  description:
    'Ближайшие старты курсов учебного центра «Лайн-Практик»: даты, время, формат, тренер, цена.',
  path: '/schedule',
})

type Params = Record<string, string | string[] | undefined>
type Props = { searchParams: Promise<Params> }

/** Запуски по выбранной программе, времени и формату и варианты для отбора. */
async function scheduleData(params: Params) {
  const [all, catalog, photos] = await Promise.all([
    getLaunches({ course: { exists: true } }),
    getCatalog(),
    getTrainerPhotos(),
  ])
  const launches = all.filter((launch) => launch.course)
  const software = new Map(catalog.courses.map((course) => [course.id, course.software]))
  const filter = scheduleFilter(launches, params)
  const found = schedulePrograms(filter.launches, software, catalog.software, params.program)
  const ofProgram = schedulePrograms(launches, software, catalog.software, found.selected)
  return {
    photos,
    launches: found.launches,
    choice: { program: found.selected, time: filter.time, format: filter.format },
    options: {
      programs: found.programs,
      total: filter.launches.filter((launch) => launch.state !== 'running').length,
      ...scheduleOptions(ofProgram.launches, filter),
    },
  }
}

/**
 * Расписание (18.12.2026): один отбор на оба вида — программа кнопками; месяц, время дня и формат
 * списками. Списком — только группы, на которые можно записаться: сначала открытая запись, ниже
 * резерв, свёрнутый (аудит 25.12.2026, № 19). Календарь показывает и уже идущие группы, открывается на первом месяце со стартом.
 */
export default async function SchedulePage({ searchParams }: Props) {
  const params = await searchParams
  const view = params.view === 'calendar' ? 'calendar' : 'list'
  const today = astanaToday()
  const { launches, photos, choice, options } = await scheduleData(params)
  const list = scheduleMonths(launches, params.month)
  const firstMonth = list.months[0]?.key ?? today.slice(0, 7)
  // Календарь назад — только если там есть уже идущие группы, вперёд — до последнего старта.
  const earliest = launches.find((launch) => launch.start >= today.slice(0, 7))?.start ?? today
  const lastMonth = list.months.at(-1)?.key ?? firstMonth
  const month = parseMonth(params.month) ?? firstMonth
  const monthHref = (to: string) => scheduleHref({ ...choice, view: 'calendar', month: to })
  return (
    <PageShell>
      <PageIntro
        title="Расписание курсов"
        lead="Выберите программу и время — записаться можно сразу на сайте. Время указано по Астане."
      />
      {list.months.length ? (
        <>
          <ScheduleFilter
            value={{ ...choice, view, month: list.selected }}
            months={list.months}
            {...options}
          />
          {view === 'calendar' ? (
            <ScheduleCalendar
              month={month}
              today={today}
              photos={photos}
              launches={launches.filter((launch) => launch.start.startsWith(month))}
              prevHref={month > earliest.slice(0, 7) ? monthHref(shiftMonth(month, -1)) : null}
              nextHref={month < lastMonth ? monthHref(shiftMonth(month, 1)) : null}
            />
          ) : (
            <ScheduleList
              parts={scheduleParts(list.shown)}
              photos={photos}
              phoneMonth={list.phoneMonth}
              rest={list.rest}
              allHref={scheduleHref({ ...choice, month: 'all' })}
              // Отобрали программу, время, формат или месяц — резерв показываем сразу.
              filtered={Boolean(list.selected || choice.program || choice.time || choice.format)}
            />
          )}
        </>
      ) : (
        <EmptyState
          text="Ближайших дат пока нет. Позвоните или напишите — подберём курс и даты."
          actions={
            <>
              <ButtonLink href="/courses" size="sm">
                Каталог курсов
              </ButtonLink>
              <ButtonLink href="/request?kind=question" variant="outline" size="sm">
                Задать вопрос
              </ButtonLink>
            </>
          }
        />
      )}
    </PageShell>
  )
}
