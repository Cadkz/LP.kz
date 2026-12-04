import Link from 'next/link'
import { type CourseCard, FORMAT_LABELS } from '@/lib/catalog'
import { formatKzt } from '@/lib/format'
import { CourseAction } from '../CourseAction/CourseAction'
import { WhatsappIcon } from '../icons/icons'
import { StateBadge } from '../StateBadge/StateBadge'
import styles from './CourseConditions.module.css'

type Props = {
  card: CourseCard
  installment: { months: number; monthly: number | null } | null
  /** Ссылка wa.me с готовым текстом про этот курс; нет номера — null. */
  whatsapp: string | null
}

const NOTES = {
  sale: null,
  reserve:
    'До старта больше трёх месяцев: запишитесь в резерв — пришлём письмо, когда откроется запись, и менеджер свяжется с вами.',
  corporate:
    'Ближайших дат нет. Соберём группу от 5 человек под вашу компанию — в удобные даты, очно или онлайн.',
} as const

/** «Условия обучения» на странице курса: формат, длительность, цена, рассрочка, старт, кнопка. */
export function CourseConditions({ card, installment, whatsapp }: Props) {
  const showPrice = card.price && card.action !== 'corporate'
  return (
    <aside className={styles.box} aria-labelledby="conditions">
      <h2 id="conditions" className={styles.title}>
        Условия обучения
      </h2>
      <dl className={styles.list}>
        {card.formats.length > 0 && (
          <div className={styles.row}>
            <dt className={styles.label}>Формат</dt>
            <dd className={styles.value}>
              {card.formats.map((format) => FORMAT_LABELS[format]).join(', ')}
            </dd>
          </div>
        )}
        {card.duration && (
          <div className={styles.row}>
            <dt className={styles.label}>Длительность</dt>
            <dd className={styles.value}>{card.duration}</dd>
          </div>
        )}
        {card.next && (
          <div className={styles.row}>
            <dt className={styles.label}>Ближайший старт</dt>
            <dd className={styles.value}>
              {card.next.period} <StateBadge state={card.next.state} />
            </dd>
          </div>
        )}
        {showPrice && card.price && (
          <div className={styles.row}>
            <dt className={styles.label}>Стоимость за слушателя</dt>
            <dd className={`${styles.value} ${styles.price}`}>{formatKzt(card.price)}</dd>
          </div>
        )}
        {showPrice && installment?.monthly && (
          <div className={styles.row}>
            <dt className={styles.label}>Рассрочка Kaspi</dt>
            <dd className={styles.value}>
              {formatKzt(installment.monthly)} в месяц, {installment.months} мес.
            </dd>
          </div>
        )}
      </dl>
      <CourseAction action={card.action} course={card.slug} launch={card.next?.id} block />
      {NOTES[card.action] && <p className={styles.note}>{NOTES[card.action]}</p>}
      <div className={styles.asks}>
        {whatsapp && (
          <a href={whatsapp} target="_blank" rel="noopener" className={styles.whatsapp}>
            <WhatsappIcon size={20} aria-hidden />
            Спросить в WhatsApp
          </a>
        )}
        <Link href={`/request?kind=question&course=${card.slug}`} className={styles.ask}>
          Задать вопрос о курсе
        </Link>
      </div>
    </aside>
  )
}
