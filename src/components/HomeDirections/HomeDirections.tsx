import { ArrowUpRight } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { plural } from '@/domain/homeStats.mjs'
import type { Direction } from '@/lib/homePage'
import styles from './HomeDirections.module.css'

/**
 * Направления обучения (арт-дирекшн 08.12.2026): асимметричная сетка — первое направление
 * крупной плиткой на 6 колонок и две строки, следующие четыре — 3 колонки, остальные — 4.
 * В плитке картинка направления, название, программы и число курсов; ведёт в каталог с
 * фильтром по теме. Данные — «Темы курсов» в админке (порядок задаёт, какая плитка крупная).
 */
export function HomeDirections({ directions }: { directions: Direction[] }) {
  return (
    <ul className={styles.grid}>
      {directions.map((direction, i) => (
        <li key={direction.slug} className={styles.cell} data-reveal="">
          <Link href={`/courses?topic=${direction.slug}`} className={styles.tile}>
            <div className={styles.picture}>
              <Image
                src={direction.image}
                alt=""
                fill
                sizes={
                  i === 0 ? '(min-width: 960px) 588px, 92vw' : '(min-width: 960px) 288px, 46vw'
                }
              />
            </div>
            <div className={styles.text}>
              <h3 className={styles.title}>{direction.title}</h3>
              {direction.programs.length > 0 && (
                <p className={styles.programs}>{direction.programs.join(' · ')}</p>
              )}
              <span className={styles.count}>
                {direction.count} {plural(direction.count, 'курс', 'курса', 'курсов')}
              </span>
            </div>
            <span className={styles.arrow} aria-hidden="true">
              <ArrowUpRight size={20} strokeWidth={1.75} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
