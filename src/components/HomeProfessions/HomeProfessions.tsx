import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { plural } from '@/domain/homeStats.mjs'
import { longWords } from '@/domain/nbsp.mjs'
import { professionSign } from '@/domain/signNames.mjs'
import type { ProfessionLink } from '@/lib/searchHints'
import { Sign } from '../graphics/Sign'
import type { SignName } from '../graphics/signs'
import styles from './HomeProfessions.module.css'

type TileProps = { href: string; title: string; sign: SignName; courses: number; about: string }

function Tile({ href, title, sign, courses, about }: TileProps) {
  return (
    <li>
      <Link href={href} className={styles.tile}>
        <span className={styles.name}>{longWords(title)}</span>{' '}
        <span className={styles.top}>
          <Sign name={sign} className={styles.sign} />
          <ArrowRight size={20} strokeWidth={1.75} aria-hidden="true" className={styles.arrow} />
        </span>
        <span className={styles.count}>
          {courses} {plural(courses, 'курс', 'курса', 'курсов')}
        </span>{' '}
        {about && <span className={styles.programs}>{about}</span>}
      </Link>
    </li>
  )
}

/**
 * «Кем вы работаете?» (аудит 25.12.2026, № 10): заголовок главной говорит о профессии — здесь её
 * выбирают. Одно нажатие — каталог только с подходящими курсами. Плитка — фирменная пиктограмма
 * «Линия практики» (30.12.2026), профессия, число курсов и программы. Последняя — весь каталог.
 */
export function HomeProfessions({
  professions,
  total,
}: {
  professions: ProfessionLink[]
  total: number
}) {
  return (
    <ul className={styles.grid}>
      {professions.map((item) => (
        <Tile
          key={item.href}
          href={item.href}
          title={item.title}
          sign={professionSign(item.slug)}
          courses={item.courses}
          about={item.programs.join(' · ')}
        />
      ))}
      <Tile
        href="/courses"
        title="Все курсы"
        sign="modules"
        courses={total}
        about="С датами и ценами"
      />
    </ul>
  )
}
