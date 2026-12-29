import Link from 'next/link'
import { plural } from '@/domain/homeStats.mjs'
import type { ProgramLink } from '@/lib/searchHints'
import styles from './HomePrograms.module.css'

/** Программ не больше: с «Все курсы» — ровно двенадцать ячеек, три ряда по четыре. */
const LIMIT = 11

/**
 * «По какой программе хотите учиться?» (аудит 15.12.2026): короткий путь для тех, кто уже знает
 * программу, — одно нажатие до её курсов. Одна белая таблица-указатель: название крупно, число
 * курсов справа (29.12.2026, владелец: блок был таким же, как плитки профессий). Порядок — программы с
 * ближайшими запусками первыми; последняя ячейка — весь каталог.
 */
export function HomePrograms({ programs, total }: { programs: ProgramLink[]; total: number }) {
  return (
    <div className={styles.table}>
      <ul className={styles.grid}>
        {programs.slice(0, LIMIT).map((program) => (
          <li key={program.href}>
            <Link href={program.href} className={styles.cell}>
              <span className={styles.name}>{program.title}</span>{' '}
              <span className={styles.count}>
                {program.courses}
                <span className={styles.word}>
                  {' '}
                  {plural(program.courses, 'курс', 'курса', 'курсов')}
                </span>
              </span>
            </Link>
          </li>
        ))}
        <li>
          <Link href="/courses" className={`${styles.cell} ${styles.all}`}>
            <span className={styles.name}>Все курсы</span>{' '}
            <span className={styles.count}>{total}</span>
          </Link>
        </li>
      </ul>
    </div>
  )
}
