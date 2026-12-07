import { ArrowRight } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import type { LaunchItem } from '@/lib/catalog'
import type { SearchHint } from '@/lib/searchHints'
import autodesk from '../../../public/images/brand/autodesk-training-center-white.png'
import { Container } from '../Container/Container'
import { HeroFacts } from '../HeroFacts/HeroFacts'
import { HeroNextStart } from '../HeroNextStart/HeroNextStart'
import { SearchBox } from '../SearchBox/SearchBox'
import { SearchHints } from '../SearchHints/SearchHints'
import styles from './HomeHero.module.css'

export type HeroTone = 'dark' | 'light'

type Props = {
  /** dark — коричневый баннер (как раньше), light — светлый тёплый фон, картинка на тёмной плашке. */
  tone: HeroTone
  /** Крупный заголовок (до 44 px) — вариант на сравнение по дизайн-аудиту 07.12.2026. */
  bigTitle: boolean
  hints: SearchHint[]
  /** Ближайший запуск — карточка поверх картинки. Нет — картинка без карточки. */
  next: LaunchItem | null
}

const LINKS = [
  { href: '/courses', label: 'Каталог курсов' },
  { href: '/schedule', label: 'Расписание' },
  { href: '/request?kind=corporate', label: 'Обучение сотрудников' },
] as const

/**
 * Первый экран главной (дизайн-аудит 07.12.2026): знак Autodesk, заголовок, крупный поиск
 * с быстрыми ссылками на программы, факты доверия; справа одна крупная картинка — здание
 * с конструкциями и инженерными сетями в разрезе — и карточка ближайшего старта поверх неё.
 */
export function HomeHero({ tone, bigTitle, hints, next }: Props) {
  const classes = [styles.inner, styles[tone], bigTitle ? styles.big : '']
  return (
    <section className={styles.hero}>
      <Container className={classes.filter(Boolean).join(' ')}>
        <div className={styles.text}>
          <div className={styles.badge}>
            <Image
              src={autodesk}
              alt="Autodesk Authorized Training Center"
              className={styles.partner}
              sizes="140px"
              priority
            />
            <p className={styles.overline}>Учебный центр с 2006 года</p>
          </div>
          <h1 className={styles.title}>Курсы для проектировщиков — очно в Астане и онлайн</h1>
          <p className={styles.lead}>
            AutoCAD, Revit, ЛИРА, SCAD, 1С и другие программы с практикующими тренерами — без отрыва
            от работы.
          </p>
          <div className={styles.search}>
            <SearchBox variant="hero" />
            <SearchHints hints={hints} tone={tone} />
          </div>
          <ul className={styles.links}>
            {LINKS.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className={styles.link}>
                  {link.label}
                  <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className={styles.visual}>
          <div className={styles.picture}>
            <Image
              src="/images/hero/bim.webp"
              alt=""
              fill
              priority
              quality={90}
              sizes="(min-width: 1200px) 552px, (min-width: 960px) 46vw, 92vw"
            />
          </div>
          {next && (
            <div className={styles.card}>
              <HeroNextStart launch={next} />
            </div>
          )}
        </div>
        <div className={styles.facts}>
          <HeroFacts tone={tone} />
        </div>
      </Container>
    </section>
  )
}
