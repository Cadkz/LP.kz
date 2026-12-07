import { ArrowRight } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import type { Direction } from '@/lib/homePage'
import styles from './HomeDirections.module.css'

/** «Курс», «курса», «курсов» по числу. */
function coursesWord(count: number) {
  const mod10 = count % 10
  const mod100 = count % 100
  if (mod10 === 1 && mod100 !== 11) return 'курс'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'курса'
  return 'курсов'
}

/**
 * Направления обучения на главной: темы курсов плитками — картинка направления, название, число
 * курсов. Плитка ведёт в каталог с фильтром по теме. Данные — «Темы курсов» в админке.
 */
export function HomeDirections({ directions }: { directions: Direction[] }) {
  return (
    <ul className={styles.grid}>
      {directions.map((direction) => (
        <li key={direction.slug} data-reveal="">
          <Link href={`/courses?topic=${direction.slug}`} className={styles.tile}>
            <div className={styles.picture}>
              <Image src={direction.image} alt="" fill sizes="(min-width: 960px) 160px, 120px" />
            </div>
            <div className={styles.text}>
              <h3 className={styles.title}>{direction.title}</h3>
              <span className={styles.count}>
                {direction.count} {coursesWord(direction.count)}
                <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
              </span>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  )
}
