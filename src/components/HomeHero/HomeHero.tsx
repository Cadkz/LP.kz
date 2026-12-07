import { ArrowRight } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import type { LaunchItem } from '@/lib/catalog'
import autodesk from '../../../public/images/brand/autodesk-training-center-white.png'
import { ButtonLink } from '../Button/Button'
import { Container } from '../Container/Container'
import { HeroNextStart } from '../HeroNextStart/HeroNextStart'
import styles from './HomeHero.module.css'

type Props = {
  /** Заголовок и текст — админка «Главная страница» (пусто — по умолчанию, src/lib/homePage.ts). */
  title: string
  lead: string
  /** Ближайший запуск — карточка под картинкой. Нет — картинка без карточки. */
  next: LaunchItem | null
}

/** Технические подписи по краям картинки — как отметки на чертеже. */
const MARKS = ['CAD', 'BIM', '3D', '01'] as const

/**
 * Первый экран главной (арт-дирекшн 08.12.2026): композиция 7 / 5 колонок на инженерной
 * сетке. Слева — надзаголовок с красной чертой, крупный короткий заголовок, текст и две
 * кнопки, ниже знак Autodesk; справа — одна крупная изометрия на тёмной плашке с отметками
 * CAD / BIM / 3D / 01 по углам и карточка ближайшего старта. Поиск — в шапке.
 */
export function HomeHero({ title, lead, next }: Props) {
  return (
    <section className={styles.hero}>
      <Container className={styles.inner}>
        <div className={styles.text}>
          <p className={styles.overline}>Учебный центр · с 2006 года</p>
          <h1 className={styles.title}>{title}</h1>
          <p className={styles.lead}>{lead}</p>
          <div className={styles.actions}>
            <ButtonLink href="/courses">Выбрать курс</ButtonLink>
            <ButtonLink href="/schedule" variant="outline">
              Расписание
            </ButtonLink>
          </div>
          <Link href="/request?kind=corporate" className={styles.corporate}>
            Нужно обучить команду? <span>Обучение сотрудников</span>
            <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
          </Link>
          <Image
            src={autodesk}
            alt="Autodesk Authorized Training Center"
            className={styles.partner}
            sizes="200px"
          />
        </div>
        <div className={styles.visual}>
          <div className={styles.picture}>
            <Image
              src="/images/hero/bim.webp"
              alt=""
              fill
              priority
              quality={90}
              sizes="(min-width: 1200px) 528px, (min-width: 960px) 40vw, 92vw"
            />
            {MARKS.map((mark) => (
              <span key={mark} className={styles.mark} aria-hidden="true">
                {mark}
              </span>
            ))}
          </div>
          {next && (
            <div className={styles.card}>
              <HeroNextStart launch={next} />
            </div>
          )}
        </div>
      </Container>
    </section>
  )
}
