import type { Metadata } from 'next'
import { ButtonLink } from '@/components/Button/Button'
import { EmptyState } from '@/components/EmptyState/EmptyState'
import { PageIntro } from '@/components/PageIntro/PageIntro'
import { PageShell } from '@/components/PageShell/PageShell'
import { ScheduleCalendar } from '@/components/ScheduleCalendar/ScheduleCalendar'
import { ScheduleList } from '@/components/ScheduleList/ScheduleList'
import { ScheduleMonths } from '@/components/ScheduleMonths/ScheduleMonths'
import { SchedulePrograms } from '@/components/SchedulePrograms/SchedulePrograms'
import { ViewTabs } from '@/components/ViewTabs/ViewTabs'
import { parseMonth } from '@/domain/calendar.mjs'
import { astanaToday } from '@/domain/courseSchedule.mjs'
import { scheduleMonths } from '@/domain/scheduleMonths.mjs'
import { schedulePrograms } from '@/domain/schedulePrograms.mjs'
import { getCatalog, getLaunches, type LaunchItem } from '@/lib/catalog'
import { pageMetadata } from '@/lib/seo'

export const metadata: Metadata = pageMetadata({
  title: 'Расписание курсов',
  description:
    'Ближайшие старты курсов учебного центра «Лайн-Практик»: даты, время, формат, тренер, цена.',
  path: '/schedule',
})

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

/** Запуски по месяцам старта. */
function byMonth(launches: LaunchItem[]) {
  const months = new Map<string, LaunchItem[]>()
  for (const launch of launches) {
    const month = launch.start.slice(0, 7)
    months.set(month, [...(months.get(month) ?? []), launch])
  }
  return months
}

/**
 * Расписание: списком по месяцам или календарём (своим кодом). Списком — только группы, на
 * которые можно записаться, с выбором месяца; на телефоне без выбора — ближайший месяц
 * (мобильный аудит 08.12.2026) и выбором программы (аудит навигации 14.12.2026). Календарь
 * показывает и уже идущие группы.
 */
export default async function SchedulePage({ searchParams }: Props) {
  const params = await searchParams
  const view = params.view === 'calendar' ? 'calendar' : 'list'
  const today = astanaToday()
  const [allLaunches, catalog] = await Promise.all([
    getLaunches({ course: { exists: true } }),
    getCatalog(),
  ])
  const launches = allLaunches.filter((l) => l.course)
  const months = byMonth(launches)
  const programs = schedulePrograms(
    launches,
    new Map(catalog.courses.map((course) => [course.id, course.software])),
    catalog.software,
    params.program,
  )
  const first = today.slice(0, 7)
  const last = [...months.keys()].at(-1) ?? first
  const month = parseMonth(params.month) ?? first
  const list = scheduleMonths(programs.launches, params.month)
  return (
    <PageShell>
      <PageIntro
        title="Расписание курсов"
        lead="Даты стартов на ближайшие месяцы. Старт позже трёх месяцев — запись в резерв: сообщим, когда откроется запись."
      />
      <ViewTabs view={view} />
      {view === 'calendar' ? (
        <ScheduleCalendar
          month={month}
          today={today}
          launches={months.get(month) ?? []}
          hasPrev={month > first}
          hasNext={month < last}
        />
      ) : list.months.length ? (
        <>
          <SchedulePrograms programs={programs.programs} selected={programs.selected} />
          <ScheduleMonths
            months={list.months}
            selected={list.selected}
            program={programs.selected}
          />
          <ScheduleList
            months={list.shown}
            phoneFirstOnly={list.phoneFirstOnly}
            rest={list.rest}
            program={programs.selected}
          />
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
