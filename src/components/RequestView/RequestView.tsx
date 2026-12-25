import { Check, Phone } from 'lucide-react'
import Link from 'next/link'
import { durationText } from '@/domain/duration.mjs'
import type { getRequestContext } from '@/lib/catalog'
import { formatKzt } from '@/lib/format'
import { WhatsappIcon } from '../icons/icons'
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

const FORMAT_TEXT = { online: 'онлайн', offline: 'очно в учебном центре' } as const

/** Подпись запуска в выборе дат: «1–14 декабря, онлайн, 120 000 ₸». */
export function launchLabel(launch: NonNullable<Context['launch']>) {
  const price = launch.price ? `, ${formatKzt(launch.price)}` : ''
  return `${launch.period}, ${FORMAT_TEXT[launch.format]}${price}`
}

/** Справа от формы без курса (обучение сотрудников, вопрос): что входит и как связаться быстрее. */
export type RequestHelp = {
  points: string[]
  phone: { label: string; href: string } | null
  whatsapp: string | null
}

/**
 * Страница заявки: слева форма, справа — какой курс и даты выбраны; без курса — что входит в
 * обучение сотрудников и телефон с WhatsApp (аудит навигации 14.12.2026: была голая форма).
 */
export function RequestView({
  context,
  page,
  help,
}: {
  context: Context
  page: string
  help?: RequestHelp
}) {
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
            {course.duration && <p className={styles.muted}>{durationText(course.duration)}</p>}
          </aside>
        )}
        {!course && help && (
          <aside className={styles.help} aria-label="Как связаться">
            {help.points.length > 0 && (
              <ul className={styles.points}>
                {help.points.map((point) => (
                  <li key={point} className={styles.point}>
                    <Check size={20} strokeWidth={1.75} aria-hidden="true" />
                    {point}
                  </li>
                ))}
              </ul>
            )}
            <p className={styles.label}>Быстрее — позвоните или напишите</p>
            {help.phone && (
              <a href={help.phone.href} className={styles.contact}>
                <Phone size={20} strokeWidth={1.75} aria-hidden="true" />
                {help.phone.label}
              </a>
            )}
            {help.whatsapp && (
              <a href={help.whatsapp} className={styles.contact} target="_blank" rel="noreferrer">
                <WhatsappIcon size={20} />
                Написать в WhatsApp
              </a>
            )}
          </aside>
        )}
      </div>
    </PageShell>
  )
}
