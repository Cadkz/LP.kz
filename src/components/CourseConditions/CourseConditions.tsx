import { Clock, MapPin, Video } from 'lucide-react'
import Link from 'next/link'
import { type CourseCard, type CourseOffer, FORMAT_LABELS } from '@/lib/catalog'
import { formatKzt } from '@/lib/format'
import { CourseCartAction } from '../CourseCartAction/CourseCartAction'
import { CoursePrice } from '../CoursePrice/CoursePrice'
import { WhatsappIcon } from '../icons/icons'
import { StateBadge } from '../StateBadge/StateBadge'
import styles from './CourseConditions.module.css'

type Props = {
  card: CourseCard
  /** Цена, рассрочка, бонусы и бронь (запись открыта и цена есть). */
  offer: CourseOffer | null
  /** Цена курса в резерве — платить, когда откроется запись (14.12); иначе null. */
  reservePrice: number | null
  /** Ссылка wa.me с готовым текстом про этот курс; нет номера — null. */
  whatsapp: string | null
}

const NOTES = {
  sale: null,
  reserve:
    'Запись откроется позже. Запишитесь в резерв без оплаты — напишем, когда откроется, и менеджер позвонит.',
  corporate:
    'Ближайших дат нет. Оставьте заявку без оплаты — можно и на одного человека: менеджер сообщит, когда наберётся группа. Для компании от 5 человек соберём отдельную группу в удобные даты.',
} as const

/**
 * Карточка покупки на странице курса (макет `Line-Practice_price-card_UX.docx`, 08.12): без
 * заголовка, три точки внимания — дата старта, цена, кнопка. Сверху старт и статус, формат и
 * длительность одной строкой с иконками; ниже цена (запись открыта) или кнопка резерва / заявки;
 * внизу — WhatsApp (нет номера — «Задать вопрос о курсе»).
 */
export function CourseConditions({ card, offer, reservePrice, whatsapp }: Props) {
  return (
    <aside className={styles.box} aria-label="Старт и стоимость курса">
      <div className={styles.start}>
        <span className={styles.label}>
          {card.action === 'reserve' ? 'Старт · запись в резерв' : 'Ближайший старт'}
        </span>
        <div className={styles.when}>
          <span className={styles.date}>{card.next ? card.next.period : 'Даты по заявке'}</span>
          {card.next && <StateBadge state={card.next.state} />}
        </div>
        {(card.formats.length > 0 || card.duration) && (
          <ul className={styles.facts}>
            {card.formats.map((format) => (
              <li key={format} className={styles.fact}>
                {format === 'online' ? (
                  <Video size={16} strokeWidth={1.75} aria-hidden />
                ) : (
                  <MapPin size={16} strokeWidth={1.75} aria-hidden />
                )}
                {FORMAT_LABELS[format]}
              </li>
            ))}
            {card.duration && (
              <li className={styles.fact}>
                <Clock size={16} strokeWidth={1.75} aria-hidden />
                {card.duration}
              </li>
            )}
          </ul>
        )}
      </div>
      <div className={styles.main}>
        {offer ? (
          <CoursePrice course={card.slug} offer={offer} />
        ) : (
          <>
            {reservePrice && (
              <p className={styles.cost}>
                <span className={styles.costLabel}>Стоимость обучения за 1 человека</span>
                <span className={styles.costSum}>{formatKzt(reservePrice)}</span>
              </p>
            )}
            <CourseCartAction card={card} block size="lg" />
            {NOTES[card.action] && <p className={styles.note}>{NOTES[card.action]}</p>}
          </>
        )}
      </div>
      <div className={styles.asks}>
        {whatsapp ? (
          <a href={whatsapp} target="_blank" rel="noopener" className={styles.whatsapp}>
            <WhatsappIcon size={20} aria-hidden />
            Спросить в WhatsApp
          </a>
        ) : (
          <Link href={`/request?kind=question&course=${card.slug}`} className={styles.ask}>
            Задать вопрос о курсе
          </Link>
        )}
      </div>
    </aside>
  )
}
