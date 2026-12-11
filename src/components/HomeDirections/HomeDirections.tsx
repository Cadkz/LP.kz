import { ArrowUpRight } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { plural } from '@/domain/homeStats.mjs'
import type { Direction } from '@/lib/homePage'
import styles from './HomeDirections.module.css'

/**
 * Направления обучения (арт-дирекшн 08.12.2026, правки владельца 08.12): на телефоне — список
 * строк с картинкой слева; от 960 px первые две плитки крупные (6 колонок), дальше по 4; картинка у всех прямоугольная 3 : 2.
 * В плитке картинка направления, название, программы и число курсов; ведёт в каталог с
 * фильтром по теме. Данные — «Темы курсов» в админке (порядок задаёт, какие плитки крупные).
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
                quality={90}
                // Картинки направлений — полоса 5 : 2, а плитка выше (2 : 1 и 3 : 2): края
                // обрезаются, и картинку нужно брать шире плитки — в 1,25 и 1,67 раза, иначе мыло.
                sizes={
                  i < 2
                    ? '(min-width: 1200px) 780px, (min-width: 640px) 63vw, 200px'
                    : '(min-width: 1200px) 680px, (min-width: 960px) 57vw, (min-width: 640px) 84vw, 200px'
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
