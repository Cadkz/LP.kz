import Link from 'next/link'
import { plural } from '@/domain/homeStats.mjs'
import type { ProgramLink } from '@/lib/searchHints'
import styles from './HomePrograms.module.css'

/** Плиток не больше: два ряда по шесть на компьютере, шесть рядов по две на телефоне. */
const LIMIT = 11

/**
 * «По какой программе хотите учиться?» (аудит 15.12.2026): короткий путь для тех, кто уже знает
 * программу, — одно нажатие до её курсов, мимо направлений. Порядок — программы с ближайшими
 * запусками первыми; последняя плитка — весь каталог.
 */
export function HomePrograms({ programs, total }: { programs: ProgramLink[]; total: number }) {
  return (
    <ul className={styles.grid}>
      {programs.slice(0, LIMIT).map((program) => (
        <li key={program.href}>
          <Link href={program.href} className={styles.tile}>
            <span className={styles.name}>{program.title}</span>
            <span className={styles.count}>
              {program.courses} {plural(program.courses, 'курс', 'курса', 'курсов')}
            </span>
          </Link>
        </li>
      ))}
      <li>
        <Link href="/courses" className={`${styles.tile} ${styles.all}`}>
          <span className={styles.name}>Все курсы</span>
          <span className={styles.count}>{total} в каталоге</span>
        </Link>
      </li>
    </ul>
  )
}
