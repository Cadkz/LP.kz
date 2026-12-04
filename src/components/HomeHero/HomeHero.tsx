import Image from 'next/image'
import { type CoverKey, coverSrc } from '@/domain/courseCover.mjs'
import autodesk from '../../../public/images/brand/autodesk-training-center-white.png'
import { ButtonLink } from '../Button/Button'
import { Container } from '../Container/Container'
import styles from './HomeHero.module.css'

/**
 * Направления для коллажа первого экрана: Revit, AutoCAD, ЛИРА/SCAD, Civil 3D — то, с чего чаще
 * всего начинают проектировщики. Это оформление, а не данные: картинки — те же обложки
 * направлений, что у курсов (public/images/covers). На телефоне видны первые две.
 */
const COLLAGE: { key: CoverKey; label: string }[] = [
  { key: 'c1', label: 'Revit' },
  { key: 'c8', label: 'AutoCAD' },
  { key: 'c4', label: 'ЛИРА и SCAD' },
  { key: 'c6', label: 'Civil 3D' },
]

/**
 * Первый экран главной: знак Autodesk Authorized Training Center рядом с заголовком, кто мы,
 * два главных пути — каталог и расписание; справа (на телефоне — ниже) коллаж обложек направлений.
 */
export function HomeHero() {
  return (
    <section className={styles.hero}>
      <Container className={styles.inner}>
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
            AutoCAD, Revit, 1С, ЛИРА, SCAD и другие программы с сертифицированными тренерами.
            Обучение без отрыва от работы, корпоративные группы и выездные курсы.
          </p>
          <div className={styles.actions}>
            <ButtonLink href="/courses">Каталог курсов</ButtonLink>
            <ButtonLink href="/schedule" variant="light">
              Расписание
            </ButtonLink>
          </div>
        </div>
        <ul className={styles.collage} aria-label="Направления обучения">
          {COLLAGE.map((tile) => (
            <li key={tile.key} className={styles.tile}>
              <Image
                src={coverSrc(tile.key)}
                alt=""
                fill
                quality={90}
                sizes="(min-width: 1200px) 230px, (min-width: 960px) 20vw, 45vw"
              />
              <span className={styles.label}>{tile.label}</span>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  )
}
