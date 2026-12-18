import Image from 'next/image'
import type { Direction } from '@/lib/homePage'
import autodesk from '../../../public/images/brand/autodesk-training-center-white-tight.png'
import { ButtonLink } from '../Button/Button'
import { Container } from '../Container/Container'
import { HeroStage } from '../HeroStage/HeroStage'
import styles from './HomeHero.module.css'

type Props = {
  /** Заголовок и текст — админка «Главная страница» (пусто — по умолчанию, src/lib/homePage.ts). */
  title: string
  lead: string
  directions: Direction[]
}

/**
 * Первый экран главной (18.12.2026, вечер): светлый, на инженерной сетке, как до переделки.
 * Заголовок отвечает «где я и что мне предлагают»: курсы каких программ и что учат с тренером.
 * Справа — модель направления без подложки, под ней выбор направления. Знак Autodesk — в ряд
 * с кнопками, а не отдельной строкой. Поиск — в шапке.
 */
export function HomeHero({ title, lead, directions }: Props) {
  return (
    <section className={styles.hero}>
      <Container className={styles.inner}>
        <div className={styles.text}>
          <h1 className={styles.title}>{title}</h1>
          <p className={styles.lead}>{lead}</p>
          <div className={styles.actions}>
            <ButtonLink href="/courses">Выбрать курс</ButtonLink>
            <ButtonLink href="/schedule" variant="outline">
              Расписание
            </ButtonLink>
            <Image
              src={autodesk}
              alt="Autodesk Authorized Training Center"
              className={styles.partner}
              sizes="140px"
            />
          </div>
        </div>
        <HeroStage directions={directions} />
      </Container>
    </section>
  )
}
