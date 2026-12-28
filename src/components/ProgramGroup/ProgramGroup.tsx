import Link from 'next/link'
import type { ProgramGroup as Group } from '@/lib/catalog'
import { formatKzt } from '@/lib/format'
import styles from './ProgramGroup.module.css'

/**
 * Похожий курс с датой у курса без неё (аудит 25.12.2026, № 6): видно, когда можно начать и на какую
 * цену рассчитывать. Подпись говорит, что это другой курс: владелец принял чужую дату за дату этого
 * (25.12.2026). Стоит в карточке записи и в блоке «Когда старт» (wide — белая карточка, от 640 px дата
 * и цена справа); вся рамка ведёт на тот курс.
 */
export function ProgramGroup({ group, wide = false }: { group: Group; wide?: boolean }) {
  const facts = [
    [group.weekdays, group.time].filter(Boolean).join(' '),
    group.formatLabel.toLowerCase(),
  ].filter(Boolean)
  return (
    <Link
      href={`/courses/${group.slug}`}
      className={wide ? `${styles.box} ${styles.wide}` : styles.box}
    >
      <span className={styles.label}>
        {group.soon ? 'Не хотите ждать? Похожий курс уже с датой' : 'Похожий курс уже с датой'}
      </span>
      <span className={styles.title}>{group.title}</span>
      {group.difference && (
        <span className={styles.difference}>Чем отличается: {group.difference}</span>
      )}
      <span className={styles.when}>
        {group.period}
        {group.state === 'reserve' && ' · запись в резерв'}
      </span>
      <span className={styles.facts}>{facts.join(' · ')}</span>
      {group.price && (
        <span className={styles.price}>
          от {formatKzt(group.price)} <span className={styles.each}>за человека</span>
        </span>
      )}
    </Link>
  )
}
