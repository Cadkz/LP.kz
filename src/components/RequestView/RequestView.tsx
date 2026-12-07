import Link from 'next/link'
import type { getRequestContext } from '@/lib/catalog'
import { formatKzt } from '@/lib/format'
import { PageIntro } from '../PageIntro/PageIntro'
import { PageShell } from '../PageShell/PageShell'
import { RequestForm } from '../RequestForm/RequestForm'
import styles from './RequestView.module.css'

type Context = NonNullable<Awaited<ReturnType<typeof getRequestContext>>>

const TITLES = {
  signup: 'Запись на курс',
  reserve: 'Запись в резерв',
  corporate: 'Обучение сотрудников',
  question: 'Вопрос учебному центру',
} as const

const LEADS = {
  signup: 'Оставьте контакты — менеджер подтвердит место и подскажет, как оплатить.',
  reserve:
    'До старта больше трёх месяцев. Запишитесь в резерв — пришлём письмо, когда откроется запись, и менеджер свяжется с вами.',
  corporate:
    'Соберём группу от 5 человек под вашу компанию — в удобные даты, очно, онлайн или с выездом к вам. Стоимость менеджер рассчитает под группу.',
  question: 'Ответим в рабочее время по телефону или на почту.',
} as const

const FORMAT_TEXT = { online: 'онлайн в Zoom', offline: 'очно в учебном центре' } as const

/** Подпись запуска в выборе дат: «1–14 декабря, онлайн в Zoom, 120 000 ₸». */
export function launchLabel(launch: NonNullable<Context['launch']>) {
  const price = launch.price ? `, ${formatKzt(launch.price)}` : ''
  return `${launch.period}, ${FORMAT_TEXT[launch.format]}${price}`
}

/** Страница заявки: слева форма, справа — какой курс и даты выбраны. */
export function RequestView({ context, page }: { context: Context; page: string }) {
  const { kind, course, launches, launch } = context
  return (
    <PageShell>
      <PageIntro title={TITLES[kind]} lead={LEADS[kind]} />
      <div className={styles.layout}>
        <div className={styles.main}>
          <RequestForm
            kind={kind}
            course={course?.slug ?? null}
            launches={launches.map((item) => ({ id: item.id, label: launchLabel(item) }))}
            launch={launch?.id ?? null}
            page={page}
          />
        </div>
        {course && (
          <aside className={styles.aside} aria-label="Курс">
            <p className={styles.label}>Курс</p>
            <Link href={`/courses/${course.slug}`} className={styles.course}>
              {course.title}
            </Link>
            {launch && launches.length === 1 && (
              <p className={styles.text}>{launchLabel(launch)}</p>
            )}
            {course.duration && <p className={styles.muted}>{course.duration}</p>}
          </aside>
        )}
      </div>
    </PageShell>
  )
}
