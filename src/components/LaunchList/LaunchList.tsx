import Link from 'next/link'
import { FORMAT_LABELS, type LaunchItem } from '@/lib/catalog'
import { formatKzt } from '@/lib/format'
import { CourseAction } from '../CourseAction/CourseAction'
import { StateBadge } from '../StateBadge/StateBadge'
import styles from './LaunchList.module.css'

type Props = {
  launches: LaunchItem[]
  /** На странице курса название курса в строке не нужно. */
  showCourse?: boolean
}

/** Запуски списком: даты и статус, курс, расписание и тренер, цена и кнопка. */
export function LaunchList({ launches, showCourse = true }: Props) {
  return (
    <ul className={styles.list}>
      {launches.map((launch) => (
        <li key={launch.id} className={styles.item}>
          <div className={styles.when}>
            <span className={styles.period}>{launch.period}</span>
            <StateBadge state={launch.state} />
          </div>
          <div className={styles.info}>
            {showCourse && launch.course && (
              <Link href={`/courses/${launch.course.slug}`} className={styles.course}>
                {launch.course.title}
              </Link>
            )}
            <ul className={styles.details}>
              <li>{FORMAT_LABELS[launch.format]}</li>
              {launch.time && <li>{launch.time}</li>}
              {launch.days && <li>занятий: {launch.days}</li>}
              {launch.trainer ? (
                <li>
                  Тренер:{' '}
                  <Link href={`/trainers/${launch.trainer.slug}`} className={styles.trainer}>
                    {launch.trainer.title}
                  </Link>
                </li>
              ) : (
                launch.teacherName && <li>Тренер: {launch.teacherName}</li>
              )}
            </ul>
          </div>
          <div className={styles.side}>
            {launch.price && <span className={styles.price}>{formatKzt(launch.price)}</span>}
            {launch.course && launch.state !== 'running' && (
              <CourseAction
                action={launch.state}
                course={launch.course.slug}
                launch={launch.code}
                size="sm"
              />
            )}
          </div>
        </li>
      ))}
    </ul>
  )
}
