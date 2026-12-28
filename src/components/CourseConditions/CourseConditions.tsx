'use client'

import { Clock, MapPin, Video } from 'lucide-react'
import Link from 'next/link'
import { closedTitle } from '@/domain/closedGroup.mjs'
import type { CourseCard, ProgramGroup as Group } from '@/lib/catalog'
import { formatKzt } from '@/lib/format'
import { CourseCartAction } from '../CourseCartAction/CourseCartAction'
import { useCourseGroup } from '../CourseGroups/CourseGroups'
import { CoursePrice } from '../CoursePrice/CoursePrice'
import { WhatsappIcon } from '../icons/icons'
import { ProgramGroup } from '../ProgramGroup/ProgramGroup'
import { StateBadge } from '../StateBadge/StateBadge'
import styles from './CourseConditions.module.css'

type Props = {
  card: CourseCard
  /** Ссылка wa.me с готовым текстом про этот курс; нет номера — null. */
  whatsapp: string | null
  /** Дат у курса нет — ближайшая группа по той же программе. */
  nearest: Group | null
}

const NOTES = {
  sale: null,
  reserve:
    'Запись откроется позже. Запишитесь в резерв без оплаты — напишем, когда откроется, и менеджер позвонит.',
  corporate: 'Оставьте заявку — напишем, как только соберём группу. Платить сейчас не нужно.',
} as const

/** Группа была, но заполнена или отменена (аудит 28.12.2026, № 19). */
const CLOSED_NOTE =
  'Оставьте заявку — напишем, как только назначим новую дату. Платить сейчас не нужно.'

/** Курс в записи: группы не ждут, смотрят в своём темпе. */
const RECORDED_NOTE =
  'Смотрите уроки в удобное время. Оставьте заявку без оплаты — менеджер сообщит цену и условия доступа.'

/**
 * Карточка покупки на странице курса: выбранная группа (CourseGroups, аудит 15.12.2026) — даты,
 * время, формат, цена и бронь меняются вместе с ней. Вид —  (макет `Line-Practice_price-card_UX.docx`, 08.12): без
 * заголовка, три точки внимания — дата старта, цена, кнопка. Сверху старт и статус, формат и
 * длительность одной строкой с иконками; ниже цена (запись открыта) или кнопка резерва / заявки;
 * внизу — WhatsApp (нет номера — «Задать вопрос о курсе»).
 */
export function CourseConditions({ card, whatsapp, nearest }: Props) {
  const { group } = useCourseGroup()
  const offer = group?.offer ?? null
  const action = group ? (group.state === 'reserve' ? 'reserve' : 'sale') : 'corporate'
  return (
    <aside id="course-buy" className={styles.box} aria-label="Старт и стоимость курса">
      <div className={styles.start}>
        <span className={styles.label}>
          {action === 'reserve'
            ? 'Старт · запись в резерв'
            : group && group.id !== card.next?.id
              ? 'Выбранная группа'
              : group
                ? 'Ближайшая группа'
                : card.recorded
                  ? 'Формат'
                  : 'Старт курса'}
        </span>
        <div className={styles.when}>
          <span className={styles.date}>
            {group
              ? group.period
              : card.recorded
                ? 'Курс в записи'
                : card.closed
                  ? closedTitle(card.closed)
                  : 'Дату ещё не назначили'}
          </span>
          {group && <StateBadge state={group.state} />}
        </div>
        {group && (
          <ul className={styles.facts}>
            {(group.time || group.weekdays) && (
              <li className={styles.fact}>
                <Clock size={16} strokeWidth={1.75} aria-hidden />
                {[group.weekdays, group.time].filter(Boolean).join(' ')}
              </li>
            )}
            <li className={styles.fact}>
              {group.format === 'online' ? (
                <Video size={16} strokeWidth={1.75} aria-hidden />
              ) : (
                <MapPin size={16} strokeWidth={1.75} aria-hidden />
              )}
              {group.formatLabel}
            </li>
          </ul>
        )}
      </div>
      <div className={styles.main}>
        {offer ? (
          <CoursePrice course={card.slug} offer={offer} />
        ) : (
          <>
            {group?.reservePrice && (
              <p className={styles.cost}>
                <span className={styles.costLabel}>Стоимость обучения за 1 человека</span>
                <span className={styles.costSum}>{formatKzt(group.reservePrice)}</span>
              </p>
            )}
            <div data-buy>
              <CourseCartAction
                course={card.slug}
                action={action}
                launch={group?.id ?? null}
                block
                size="lg"
                recorded={card.recorded && !group}
                checkout="Перейти к оформлению"
              />
            </div>
            {NOTES[action] && (
              <p className={styles.note}>
                {card.recorded && !group
                  ? RECORDED_NOTE
                  : card.closed && !group
                    ? CLOSED_NOTE
                    : NOTES[action]}
              </p>
            )}
            {!group && nearest && <ProgramGroup group={nearest} />}
          </>
        )}
      </div>
      <div className={styles.asks}>
        {whatsapp ? (
          <a
            href={whatsapp}
            target="_blank"
            rel="noopener"
            className={`${styles.whatsapp} touch-zone`}
          >
            <WhatsappIcon size={20} aria-hidden />
            Спросить в WhatsApp
          </a>
        ) : (
          <Link
            href={`/request?kind=question&course=${card.slug}`}
            className={`${styles.ask} touch-zone`}
          >
            Задать вопрос о курсе
          </Link>
        )}
      </div>
    </aside>
  )
}
