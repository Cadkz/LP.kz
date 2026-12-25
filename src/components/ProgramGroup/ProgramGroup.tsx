import Link from 'next/link'
import type { ProgramGroup as Group } from '@/lib/catalog'
import { formatKzt } from '@/lib/format'
import styles from './ProgramGroup.module.css'

/**
 * «Ближайшая группа по этой программе» у курса без даты (аудит 25.12.2026, № 6): человек видит, когда
 * можно начать и на какую цену рассчитывать, а не только «Даты по заявке». Стоит в карточке записи и в
 * блоке «Даты»; вся рамка ведёт на тот курс.
 */
export function ProgramGroup({ group }: { group: Group }) {
  const facts = [
    [group.weekdays, group.time].filter(Boolean).join(' '),
    group.formatLabel.toLowerCase(),
  ].filter(Boolean)
  return (
    <Link href={`/courses/${group.slug}`} className={styles.box}>
      <span className={styles.label}>Ближайшая группа по этой программе</span>
      <span className={styles.title}>{group.title}</span>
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
