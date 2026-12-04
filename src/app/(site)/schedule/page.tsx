import type { Metadata } from 'next'
import { ButtonLink } from '@/components/Button/Button'
import { EmptyState } from '@/components/EmptyState/EmptyState'
import { PageIntro } from '@/components/PageIntro/PageIntro'
import { PageShell } from '@/components/PageShell/PageShell'
import { ScheduleCalendar } from '@/components/ScheduleCalendar/ScheduleCalendar'
import { ScheduleList } from '@/components/ScheduleList/ScheduleList'
import { ViewTabs } from '@/components/ViewTabs/ViewTabs'
import { parseMonth } from '@/domain/calendar.mjs'
import { astanaToday } from '@/domain/courseSchedule.mjs'
import { getLaunches, type LaunchItem } from '@/lib/catalog'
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

/** Расписание: списком по месяцам или календарём (своим кодом). */
export default async function SchedulePage({ searchParams }: Props) {
  const params = await searchParams
  const view = params.view === 'calendar' ? 'calendar' : 'list'
  const today = astanaToday()
  const launches = (await getLaunches({ course: { exists: true } })).filter((l) => l.course)
  const months = byMonth(launches)
  const first = today.slice(0, 7)
  const last = [...months.keys()].at(-1) ?? first
  const month = parseMonth(params.month) ?? first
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
      ) : launches.length ? (
        <ScheduleList months={months} />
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
