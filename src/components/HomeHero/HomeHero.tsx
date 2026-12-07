import Image from 'next/image'
import Link from 'next/link'
import autodesk from '../../../public/images/brand/autodesk-training-center-white.png'
import { ButtonLink } from '../Button/Button'
import { Container } from '../Container/Container'
import styles from './HomeHero.module.css'

/**
 * Направления для коллажа первого экрана: Revit, AutoCAD, ЛИРА/SCAD, Civil 3D — то, с чего чаще
 * всего начинают проектировщики. Это оформление, а не данные: картинки — те же обложки
 * направлений, что у курсов, но кадр 4 : 3 с предметом целиком (public/images/hero — из
 * public/images/covers, фон выровнен в --color-ink). На телефоне видны первые две.
 */
const COLLAGE: { src: string; label: string }[] = [
  { src: '/images/hero/1.webp', label: 'Revit' },
  { src: '/images/hero/8.webp', label: 'AutoCAD' },
  { src: '/images/hero/4.webp', label: 'ЛИРА и SCAD' },
  { src: '/images/hero/6.webp', label: 'Civil 3D' },
]

/**
 * Первый экран главной: знак Autodesk Authorized Training Center рядом с заголовком, кто мы,
 * два главных пути — каталог и расписание, ссылка «Обучение сотрудников» для компаний; справа (на телефоне — ниже) коллаж обложек направлений.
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
          <p className={styles.corporate}>
            Нужно обучить команду?{' '}
            <Link href="/request?kind=corporate" className={styles.corporateLink}>
              Обучение сотрудников
            </Link>{' '}
            — своя группа от 5 человек, очно, онлайн или выезд к вам.
          </p>
        </div>
        <ul className={styles.collage} aria-label="Направления обучения">
          {COLLAGE.map((tile) => (
            <li key={tile.src} className={styles.tile}>
              <Image
                src={tile.src}
                alt=""
                fill
                quality={90}
                sizes="(min-width: 1200px) 240px, (min-width: 960px) 20vw, (min-width: 640px) 22vw, 45vw"
              />
              <span className={styles.label}>{tile.label}</span>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  )
}
