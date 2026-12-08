import Link from 'next/link'
import { type CourseCard, type CourseOffer, FORMAT_LABELS } from '@/lib/catalog'
import { CourseCartAction } from '../CourseCartAction/CourseCartAction'
import { CoursePrice } from '../CoursePrice/CoursePrice'
import { WhatsappIcon } from '../icons/icons'
import { StateBadge } from '../StateBadge/StateBadge'
import styles from './CourseConditions.module.css'

type Props = {
  card: CourseCard
  /** Цена, рассрочка, бонусы и бронь (запись открыта и цена есть). */
  offer: CourseOffer | null
  /** Ссылка wa.me с готовым текстом про этот курс; нет номера — null. */
  whatsapp: string | null
}

const NOTES = {
  sale: null,
  reserve:
    'До старта больше трёх месяцев: запишитесь в резерв, платить сейчас не нужно — пришлём письмо, когда откроется запись, и менеджер свяжется с вами.',
  corporate:
    'Ближайших дат нет. Оставьте заявку без оплаты — можно и на одного человека: менеджер сообщит, когда наберётся группа. Для компании от 5 человек соберём отдельную группу в удобные даты.',
} as const

/**
 * «Условия обучения» на странице курса: формат, длительность, старт и кнопка. Цены в списках нет
 * (решение 07.12); запись открыта — цена сразу (решение 08.12: цена, в месяц, «от» с бонусами,
 * бронь) и «В корзину»; резерв и курс без дат кладутся в корзину без оплаты.
 */
export function CourseConditions({ card, offer, whatsapp }: Props) {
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
      </dl>
      {offer ? (
        <CoursePrice course={card.slug} offer={offer} />
      ) : (
        <CourseCartAction card={card} block />
      )}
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
