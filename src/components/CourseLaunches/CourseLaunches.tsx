'use client'

import { ChevronDown } from 'lucide-react'
import { useId } from 'react'
import { type ClosedGroup, closedTitle } from '@/domain/closedGroup.mjs'
import { seatsHint } from '@/domain/launchOffer.mjs'
import type { CourseGroup, ProgramGroup as Group } from '@/lib/catalog'
import { formatKzt } from '@/lib/format'
import { ButtonLink } from '../Button/Button'
import { CourseCartAction } from '../CourseCartAction/CourseCartAction'
import { useCourseGroup } from '../CourseGroups/CourseGroups'
import { CourseNoDate } from '../CourseNoDate/CourseNoDate'
import { CourseSection } from '../CourseSection/CourseSection'
import { EmptyState } from '../EmptyState/EmptyState'
import { ProgramGroup } from '../ProgramGroup/ProgramGroup'
import { StateBadge } from '../StateBadge/StateBadge'
import styles from './CourseLaunches.module.css'

/** Сколько групп видно сразу; остальные — под «Ещё даты». */
const FIRST = 4

/** Значение, одинаковое у всех групп, — показываем его один раз над списком. */
function same<T>(groups: CourseGroup[], pick: (group: CourseGroup) => T | null) {
  const first = groups[0] ? pick(groups[0]) : null
  return first !== null && groups.every((group) => pick(group) === first) ? first : null
}

/** Группа строкой-переключателем: даты, время и формат (если разные), места, цена. */
function GroupRow({ group, name, common }: { group: CourseGroup; name: string; common: string[] }) {
  const { group: chosen, select } = useCourseGroup()
  const details = [
    group.weekdays,
    group.time,
    group.formatLabel,
    group.days && `занятий: ${group.days}`,
  ].filter((text): text is string => Boolean(text) && !common.includes(String(text)))
  const price = group.offer?.price ?? group.reservePrice
  return (
    <label className={styles.row}>
      <input
        type="radio"
        name={name}
        className={styles.radio}
        checked={chosen?.id === group.id}
        disabled={group.state === 'full'}
        onChange={() => select(group.id)}
      />
      <span className={styles.when}>
        <span className={styles.period}>{group.period}</span>
        {details.length > 0 && <span className={styles.muted}>{details.join(' · ')}</span>}
      </span>
      <span className={styles.state}>
        <StateBadge state={group.state} />
        {group.state === 'sale' && seatsHint(group.seatsLeft) && (
          <span className={styles.seats}>{seatsHint(group.seatsLeft)}</span>
        )}
      </span>
      {price && <span className={styles.price}>{formatKzt(price)}</span>}
    </label>
  )
}

/**
 * «Даты» курса (аудит 15.12.2026): группы одним списком, выбранная сразу меняет карточку записи
 * и полосу на телефоне (CourseGroups). Время, формат и число занятий, одинаковые у всех групп, —
 * один раз над списком. Уже идущие группы — строкой под ним: записаться на них нельзя. Дат нет —
 * заявка без оплаты, для компании от 5 человек — своя группа.
 */
export function CourseLaunches({
  running,
  course,
  whatsapp,
  nearest,
  closed,
}: {
  /** Периоды уже идущих групп. */
  running: string[]
  course: string
  whatsapp: string | null
  /** Дат нет — ближайшая группа по той же программе. */
  nearest: Group | null
  /** Все группы заполнены или отменены — так и говорим (аудит 28.12.2026, № 19). */
  closed: ClosedGroup | null
}) {
  const { groups: all } = useCourseGroup()
  // Записаться не на что — вместо списка из одних «Мест нет» причина и заявка.
  const groups = closed ? [] : all
  const name = useId()
  const common = [
    same(groups, (group) => group.weekdays),
    same(groups, (group) => group.time),
    same(groups, (group) => group.formatLabel),
    same(groups, (group) => (group.days ? `занятий: ${group.days}` : null)),
  ].filter((text) => text !== null)
  const row = (group: CourseGroup) => (
    <GroupRow key={group.id} group={group} name={name} common={common} />
  )
  const rest = groups.slice(FIRST)
  return (
    <CourseSection
      id="dates"
      title={
        groups.length > 1 ? 'Выберите даты' : groups.length ? 'Ближайшая группа' : 'Когда старт'
      }
    >
      {groups.length > 0 ? (
        <>
          {common.length > 0 && <p className={styles.common}>{common.join(' · ')}</p>}
          <fieldset className={styles.list}>
            <legend className={styles.legend}>Группа</legend>
            {groups.slice(0, FIRST).map(row)}
            {rest.length > 0 && (
              <details className={styles.more}>
                <summary className={styles.summary}>
                  Ещё даты
                  <span className={styles.count}>{rest.length}</span>
                  <ChevronDown
                    size={20}
                    strokeWidth={1.75}
                    aria-hidden
                    className={styles.chevron}
                  />
                </summary>
                {rest.map(row)}
              </details>
            )}
          </fieldset>
          {running.length > 0 && (
            <p className={styles.common}>Уже занимаются: {running.join(', ')}</p>
          )}
          <CourseNoDate course={course} whatsapp={whatsapp} />
        </>
      ) : (
        <>
          {/* Сначала правда об этом курсе, потом похожий с датой (владелец 25.12.2026: «дат нет, но они
              написаны» — дата чужого курса стояла первой). */}
          <EmptyState
            title={closed ? closedTitle(closed) : 'Дату ещё не назначили'}
            text={`${closed ? 'Новую дату пока не назначили. ' : ''}Оставьте заявку — напишем, как только соберём группу. Платить сейчас не нужно. Для компании от 5 человек назначим удобные вам даты.`}
            actions={
              <>
                <CourseCartAction
                  course={course}
                  action="corporate"
                  launch={null}
                  size="lg"
                  checkout="Перейти к заявке"
                />
                {whatsapp && (
                  <ButtonLink href={whatsapp} variant="outline" external>
                    Спросить в WhatsApp
                  </ButtonLink>
                )}
                <ButtonLink href={`/request?kind=corporate&course=${course}`} variant="outline">
                  Группа для компании
                </ButtonLink>
              </>
            }
          />
          {nearest && <ProgramGroup group={nearest} wide />}
        </>
      )}
    </CourseSection>
  )
}
