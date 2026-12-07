import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { FORMAT_SHORT, type LaunchItem } from '@/lib/catalog'
import { StateBadge } from '../StateBadge/StateBadge'
import styles from './HeroNextStart.module.css'

/**
 * Карточка поверх картинки первого экрана: ближайший запуск, на который можно записаться.
 * Показывает, что это учебный центр с живым расписанием, а не проектное бюро. Данные — из
 * «Ближайших запусков» главной.
 */
export function HeroNextStart({ launch }: { launch: LaunchItem }) {
  if (!launch.course) return null
  return (
    <Link href={`/courses/${launch.course.slug}`} className={styles.card}>
      <span className={styles.label}>Ближайший старт</span>
      <span className={styles.title}>{launch.course.shortTitle}</span>
      <span className={styles.meta}>
        {launch.period} · {FORMAT_SHORT[launch.format]}
      </span>
      <span className={styles.foot}>
        <StateBadge state={launch.state} />
        <ArrowRight size={20} strokeWidth={1.75} aria-hidden="true" className={styles.arrow} />
      </span>
    </Link>
  )
}
