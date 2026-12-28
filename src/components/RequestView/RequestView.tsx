import Link from 'next/link'
import { durationText } from '@/domain/duration.mjs'
import type { RequestTopic } from '@/domain/requestTopic.mjs'
import type { getRequestContext } from '@/lib/catalog'
import { formatKzt } from '@/lib/format'
import { PageIntro } from '../PageIntro/PageIntro'
import { PageShell } from '../PageShell/PageShell'
import { RequestContacts } from '../RequestContacts/RequestContacts'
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

const FORMAT_TEXT = { online: 'онлайн', offline: 'очно в учебном центре' } as const

/** Подпись запуска в выборе дат: «1–14 декабря, онлайн, 120 000 ₸». */
export function launchLabel(launch: NonNullable<Context['launch']>) {
  const price = launch.price ? `, ${formatKzt(launch.price)}` : ''
  return `${launch.period}, ${FORMAT_TEXT[launch.format]}${price}`
}

/** Справа от формы без курса: как связаться быстрее. */
export type RequestHelp = {
  phone: { label: string; href: string } | null
  whatsapp: string | null
}

/**
 * Страница заявки: слева форма, справа — какой курс и даты выбраны; без курса — телефон и WhatsApp.
 * topic — о чём вопрос («цена экзамена»): свой заголовок и готовый текст, его можно дописать.
 */
export function RequestView({
  context,
  page,
  help,
  topic,
}: {
  context: Context
  page: string
  help?: RequestHelp
  topic?: RequestTopic | null
}) {
  const { kind, course, launches, launch } = context
  return (
    <PageShell>
      <PageIntro title={topic?.title ?? TITLES[kind]} lead={topic?.lead ?? LEADS[kind]} />
      <div className={styles.layout}>
        <div className={styles.main}>
          <RequestForm
            kind={kind}
            course={course?.slug ?? null}
            launches={launches.map((item) => ({ id: item.id, label: launchLabel(item) }))}
            launch={launch?.id ?? null}
            page={page}
            topic={topic ?? null}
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
            {course.duration && <p className={styles.muted}>{durationText(course.duration)}</p>}
          </aside>
        )}
        {!course && help && (
          <aside className={styles.help} aria-label="Как связаться">
            <RequestContacts {...help} />
          </aside>
        )}
      </div>
    </PageShell>
  )
}
