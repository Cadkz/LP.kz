import {
  ArrowRight,
  Boxes,
  Building2,
  Calculator,
  Cog,
  DraftingCompass,
  Fan,
  type LucideIcon,
  MapPinned,
  ReceiptText,
  Route,
  UserRound,
} from 'lucide-react'
import Link from 'next/link'
import { plural } from '@/domain/homeStats.mjs'
import type { ProfessionLink } from '@/lib/searchHints'
import styles from './HomeProfessions.module.css'

/** Значок профессии — по адресу из src/domain/professions.mjs; новая профессия — человек. */
const ICONS: Record<string, LucideIcon> = {
  arhitektor: DraftingCompass,
  konstruktor: Building2,
  'inzhener-setey': Fan,
  geodezist: MapPinned,
  'genplan-i-dorogi': Route,
  smetchik: Calculator,
  'bim-menedzher': Boxes,
  mashinostroitel: Cog,
  buhgalter: ReceiptText,
}

const ICON = { size: 24, strokeWidth: 1.75, 'aria-hidden': true } as const

/**
 * «Кем вы работаете?» (аудит 25.12.2026, № 10): заголовок главной говорит о профессии — здесь её
 * выбирают. Одно нажатие — каталог только с подходящими курсами. Плитка — значок, профессия и её
 * программы (29.12.2026, владелец: плитки профессий и программ были одинаковыми). Последняя — весь каталог.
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
      {professions.map((item) => {
        const Icon = ICONS[item.slug] ?? UserRound
        return (
          <li key={item.href}>
            <Link href={item.href} className={styles.tile}>
              <span className={styles.name}>{item.title}</span>{' '}
              <span className={styles.top}>
                <span className={styles.icon}>
                  <Icon {...ICON} />
                </span>
                <span className={styles.count}>
                  {item.courses} {plural(item.courses, 'курс', 'курса', 'курсов')}
                </span>
              </span>
              {item.programs.length > 0 && (
                <span className={styles.programs}>{item.programs.join(' · ')}</span>
              )}
            </Link>
          </li>
        )
      })}
      <li>
        <Link href="/courses" className={`${styles.tile} ${styles.all}`}>
          <span className={styles.name}>Все курсы</span>{' '}
          <span className={styles.top}>
            <span className={styles.icon}>
              <ArrowRight {...ICON} />
            </span>
            <span className={styles.count}>
              {total} {plural(total, 'курс', 'курса', 'курсов')}
            </span>
          </span>
          <span className={styles.programs}>Весь каталог с датами и ценами</span>
        </Link>
      </li>
    </ul>
  )
}
